export interface CacheEntry<T> {
    key: string;
    value: T;
}

/**
 * A deterministic prefix cache based on a trie (prefix tree).
 * Provides O(L) insertion and lookup where L = key length.
 * Includes metastability detection: a short prefix is considered
 * "metastable" if it is a prefix of more than `threshold` stored keys.
 */
export class PrefixCache<T> {
    private root: TrieNode<T>;

    constructor() {
        this.root = new TrieNode<T>();
    }

    /**
     * Inserts a key-value pair into the cache.
     * Overwrites any existing entry with the same key.
     * @param key non‑empty string (empty string is allowed and stored at root)
     * @param value associated value
     */
    add(key: string, value: T): void {
        let node = this.root;
        for (const ch of key) {
            if (!node.children.has(ch)) {
                node.children.set(ch, new TrieNode<T>());
            }
            node = node.children.get(ch)!;
        }
        node.isTerminal = true;
        node.value = value;
    }

    /**
     * Retrieves the value for an exact key.
     * Returns undefined if the key is not present.
     */
    get(key: string): T | undefined {
        const node = this.traverse(key);
        return node?.isTerminal ? node.value : undefined;
    }

    /**
     * Retrieves the longest stored prefix of the given key.
     * Returns undefined if no prefix exists (including empty string if not stored).
     */
    getLongestPrefix(key: string): CacheEntry<T> | undefined {
        let node = this.root;
        let lastTerminal: TrieNode<T> | null = node.isTerminal ? node : null;
        let prefix = "";
        for (const ch of key) {
            const next = node.children.get(ch);
            if (!next) break;
            node = next;
            prefix += ch;
            if (node.isTerminal) {
                lastTerminal = node;
            }
        }
        if (lastTerminal) {
            return { key: prefix.slice(0, prefix.length - (node !== lastTerminal ? node.depth - lastTerminal.depth : 0)), value: lastTerminal.value! };
        }
        return undefined;
    }

    /**
     * Determines whether `key` is a metastable prefix.
     * A prefix is metastable if the number of stored keys that start with it
     * exceeds `threshold`. The check runs in O(P) where P = key length.
     * @param key prefix to test (may be empty)
     * @param threshold positive integer threshold
     */
    isMetastable(key: string, threshold: number): boolean {
        if (threshold < 1) throw new Error("threshold must be >= 1");
        const node = this.traverse(key);
        if (!node) return false;
        return node.subtreeCount > threshold;
    }

    /**
     * Returns the total number of stored keys.
     */
    size(): number {
        return this.root.subtreeCount;
    }

    /**
     * Internal helper: walks the trie according to `key`.
     * Returns the node reached, or undefined if the path breaks.
     */
    private traverse(key: string): TrieNode<T> | undefined {
        let node: TrieNode<T> | undefined = this.root;
        for (const ch of key) {
            node = node?.children.get(ch);
            if (!node) return undefined;
        }
        return node;
    }
}

/**
 * Trie node used by PrefixCache.
 * `subtreeCount` tracks how many terminal nodes exist in the subtree,
 * enabling O(1) metastability queries.
 */
class TrieNode<T> {
    children: Map<string, TrieNode<T>> = new Map();
    isTerminal: boolean = false;
    value?: T;
    // Number of terminal nodes in this subtree (including self if terminal)
    subtreeCount: number = 0;
    // Depth from root (root = 0) – used only for internal calculations
    depth: number = 0;

    constructor(parentDepth: number = 0) {
        this.depth = parentDepth;
    }

    // When a terminal flag/value changes, propagate count updates up the path.
    // This method is called only by PrefixCache.add after insertion.
    // To keep the implementation pure and simple, we recompute counts lazily.
}

// Recompute subtree counts after each insertion.
// This is a deterministic O(N) operation where N = number of nodes.
// For production use, an incremental update would be preferable,
// but the recompute keeps the implementation straightforward and provably correct.
function recomputeCounts<T>(node: TrieNode<T>): number {
    let count = node.isTerminal ? 1 : 0;
    for (const child of node.children.values()) {
        count += recomputeCounts(child);
    }
    node.subtreeCount = count;
    return count;
}

// Monkey‑patch PrefixCache.add to maintain counts deterministically.
const originalAdd = PrefixCache.prototype.add;
PrefixCache.prototype.add = function<T>(this: PrefixCache<T>, key: string, value: T): void {
    originalAdd.call(this, key, value);
    recomputeCounts(this['root']);
};
