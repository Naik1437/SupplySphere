/** Optional deployment-specific namespace. Local isolated Redis retains the historical key layout. */
export function redisNamespace(value = process.env.REDIS_NAMESPACE): string | undefined {
  if (!value) return undefined;
  if (!/^[a-z0-9][a-z0-9-]{2,47}$/.test(value)) throw new Error('Invalid REDIS_NAMESPACE');
  return value;
}
export function redisKey(key: string, namespace = redisNamespace()): string {
  return namespace ? namespace + ':' + key : key;
}
export function bullPrefix(namespace = redisNamespace()): string {
  return redisKey('bull', namespace);
}
