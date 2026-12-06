export interface HashEntry<K, V> {
    key: K;
    value: V;
    deleted: boolean;
}

export type HashFunction<K> = (key: K) => number;
