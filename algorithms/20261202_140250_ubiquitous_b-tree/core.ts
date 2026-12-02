export class BTreeNode {
    public keys: number[] = [];
    public children: BTreeNode[] = [];
    public leaf: boolean;

    constructor(public readonly t: number, leaf: boolean) {
        this.leaf = leaf;
    }

    // Find the first index i such that keys[i] >= k
    private findKey(k: number): number {
        let idx = 0;
        while (idx < this.keys.length && this.keys[idx] < k) {
            idx++;
        }
        return idx;
    }

    // Search for key k in the subtree rooted with this node
    public search(k: number): BTreeNode | null {
        const i = this.findKey(k);
        if (i < this.keys.length && this.keys[i] === k) {
            return this;
        }
        if (this.leaf) {
            return null;
        }
        return this.children[i].search(k);
    }

    // Split the child y of this node at index i
    public splitChild(i: number, y: BTreeNode): void {
        const z = new BTreeNode(y.t, y.leaf);
        // z gets t-1 keys from y
        for (let j = 0; j < this.t - 1; j++) {
            z.keys.push(y.keys[j + this.t]);
        }
        // If y is not leaf, transfer t children to z
        if (!y.leaf) {
            for (let j = 0; j < this.t; j++) {
                z.children.push(y.children[j + this.t]);
            }
        }
        // Reduce y's key count
        y.keys.length = this.t - 1;
        if (!y.leaf) {
            y.children.length = this.t;
        }
        // Insert new child z into this.children
        this.children.splice(i + 1, 0, z);
        // Move middle key of y up to this.keys
        this.keys.splice(i, 0, y.keys[this.t - 1]);
    }

    // Insert a key into a node that is guaranteed not full
    public insertNonFull(k: number): void {
        let i = this.keys.length - 1;
        if (this.leaf) {
            // Insert the new key into the correct position
            while (i >= 0 && this.keys[i] > k) {
                i--;
            }
            // Avoid duplicates
            if (i >= 0 && this.keys[i] === k) {
                return;
            }
            this.keys.splice(i + 1, 0, k);
        } else {
            // Find child which is going to have the new key
            while (i >= 0 && this.keys[i] > k) {
                i--;
            }
            i++;
            // If the found child is full, split it
            if (this.children[i].keys.length === 2 * this.t - 1) {
                this.splitChild(i, this.children[i]);
                // After split, the middle key moves up and we need to decide which child to descend
                if (k > this.keys[i]) {
                    i++;
                } else if (k === this.keys[i]) {
                    return; // duplicate
                }
            }
            this.children[i].insertNonFull(k);
        }
    }

    // In-order traversal, accumulating keys into arr
    public traverse(arr: number[]): void {
        for (let i = 0; i < this.keys.length; i++) {
            if (!this.leaf) {
                this.children[i].traverse(arr);
            }
            arr.push(this.keys[i]);
        }
        if (!this.leaf) {
            this.children[this.keys.length].traverse(arr);
        }
    }
}

export class BTree {
    private root: BTreeNode;
    private readonly t: number;

    constructor(t: number) {
        if (t < 2) {
            throw new Error("B-Tree minimum degree must be at least 2");
        }
        this.t = t;
        this.root = new BTreeNode(t, true);
    }

    public search(k: number): number | null {
        const node = this.root.search(k);
        return node ? k : null;
    }

    public insert(k: number): void {
        const r = this.root;
        if (r.keys.length === 2 * this.t - 1) {
            const s = new BTreeNode(this.t, false);
            s.children.push(r);
            s.splitChild(0, r);
            this.root = s;
            s.insertNonFull(k);
        } else {
            r.insertNonFull(k);
        }
    }

    public traverse(): number[] {
        const result: number[] = [];
        this.root.traverse(result);
        return result;
    }
}
