import { isIP } from 'node:net';

/**
 * Validación best-effort de URLs que el servidor va a usar como endpoint de
 * red. Bloquea esquemas inseguros, credenciales embebidas, puertos distintos
 * de 443, hosts locales y direcciones IP privadas/reservadas.
 *
 * No hace resolución DNS: un hostname público que resuelva a una IP privada
 * podría saltarse esta comprobación. Hoy el endpoint R2 solo lo configura un
 * ADMIN global; si en el futuro se abren administradores por marca, habrá que
 * añadir además un resolvedor DNS con IP pinneada.
 */
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata',
  'metadata.google.internal',
  'instance-data',
  'instance-data.ec2.internal',
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.home.arpa',
  '.lan',
];

export function isSafePublicHttpsUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    if (url.username !== '' || url.password !== '') return false;
    if (url.port !== '' && url.port !== '443') return false;

    const hostname = normalizeHostname(url.hostname).toLowerCase();
    if (hostname === '') return false;
    if (BLOCKED_HOSTNAMES.has(hostname)) return false;
    if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
      return false;
    }

    const ipVersion = isIP(hostname);
    if (ipVersion === 4) return !isPrivateIpv4(hostname);
    if (ipVersion === 6) return !isPrivateIpv6(hostname);
    return true;
  } catch {
    return false;
  }
}

/** `*.r2.cloudflarestorage.com` es el endpoint S3 autenticado, no la URL pública. */
export function isR2PrivateEndpoint(raw: string): boolean {
  try {
    return normalizeHostname(new URL(raw).hostname)
      .toLowerCase()
      .endsWith('.r2.cloudflarestorage.com');
  } catch {
    return false;
  }
}

function normalizeHostname(hostname: string): string {
  const unwrapped =
    hostname.startsWith('[') && hostname.endsWith(']')
      ? hostname.slice(1, -1)
      : hostname;
  return unwrapped.replace(/\.$/, '');
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }

  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const groups = ipv6Groups(ip);
  if (groups === null) return true;

  // :: y ::1
  if (groups.every((group) => group === 0)) return true;
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) {
    return true;
  }

  // fc00::/7 (unique local), fe80::/10 (link local), ff00::/8 (multicast).
  if ((groups[0] & 0xfe00) === 0xfc00) return true;
  if ((groups[0] & 0xffc0) === 0xfe80) return true;
  if ((groups[0] & 0xff00) === 0xff00) return true;

  // 2001:db8::/32 (documentación).
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;

  // IPv4 mapeada (::ffff:a.b.c.d) y compatible (::a.b.c.d).
  if (
    groups.slice(0, 5).every((group) => group === 0) &&
    groups[5] === 0xffff
  ) {
    return isPrivateIpv4FromGroups(groups[6], groups[7]);
  }
  if (groups.slice(0, 6).every((group) => group === 0)) {
    return isPrivateIpv4FromGroups(groups[6], groups[7]);
  }

  // NAT64 (64:ff9b::/96): los últimos 32 bits son una IPv4.
  if (groups[0] === 0x0064 && groups[1] === 0xff9b) {
    return isPrivateIpv4FromGroups(groups[6], groups[7]);
  }

  return false;
}

function isPrivateIpv4FromGroups(high: number, low: number): boolean {
  return isPrivateIpv4(
    `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`,
  );
}

function ipv6Groups(ip: string): number[] | null {
  let value = ip.toLowerCase();
  const zoneIndex = value.indexOf('%');
  if (zoneIndex >= 0) value = value.slice(0, zoneIndex);

  let groups: string[];
  if (value.includes('::')) {
    const [left, right] = value.split('::');
    if (value.split('::').length > 2) return null;
    const leftGroups = left === '' ? [] : left.split(':');
    const rightGroups = right === '' ? [] : right.split(':');
    const missing = 8 - leftGroups.length - rightGroups.length;
    if (missing < 0) return null;
    groups = [
      ...leftGroups,
      ...Array.from({ length: missing }, () => '0'),
      ...rightGroups,
    ];
  } else {
    groups = value.split(':');
  }

  if (groups.length !== 8) return null;
  const parsed = groups.map((group) => Number.parseInt(group, 16));
  if (parsed.some((group) => !Number.isInteger(group) || group < 0 || group > 0xffff)) {
    return null;
  }
  return parsed;
}
