import { Intervention, Step, Parameter } from "./types";

/**
 * Core class representing a validated intervention template.
 * All public methods are pure and side‑effect free.
 */
export class InterventionTemplate implements Intervention {
    public readonly id: string;
    public readonly title: string;
    public readonly description: string;
    public readonly steps: Step[];
    public readonly parameters: Parameter[];
    public readonly replicationGuidelines?: string;

    /**
     * Constructs a new InterventionTemplate after deep validation.
     * @param data Partial data – missing fields will cause a thrown Error.
     */
    constructor(data: Partial<Intervention>) {
        // Validate presence of required fields
        if (!data.id) throw new Error("Intervention must have an 'id'.");
        if (!data.title) throw new Error("Intervention must have a 'title'.");
        if (!data.description) throw new Error("Intervention must have a 'description'.");
        if (!data.steps) throw new Error("Intervention must have a 'steps' array.");
        if (!data.parameters) throw new Error("Intervention must have a 'parameters' array.");

        // Defensive copy
        const stepsCopy = deepCopyArray(data.steps);
        const paramsCopy = deepCopyArray(data.parameters);

        // Validate internal invariants
        InterventionTemplate.validateSteps(stepsCopy);
        InterventionTemplate.validateParameters(paramsCopy);

        // Normalise ordering (steps sorted by order)
        this.steps = stepsCopy.sort((a, b) => a.order - b.order);
        this.parameters = paramsCopy.sort((a, b) => a.name.localeCompare(b.name));

        this.id = data.id;
        this.title = data.title;
        this.description = data.description;
        this.replicationGuidelines = data.replicationGuidelines;
    }

    /** Static validator for a fully‑formed Intervention object. */
    public static validate(intervention: Intervention): void {
        if (!intervention.id) throw new Error("Missing id.");
        if (!intervention.title) throw new Error("Missing title.");
        if (!intervention.description) throw new Error("Missing description.");
        if (!Array.isArray(intervention.steps)) throw new Error("Steps must be an array.");
        if (!Array.isArray(intervention.parameters)) throw new Error("Parameters must be an array.");

        InterventionTemplate.validateSteps(intervention.steps);
        InterventionTemplate.validateParameters(intervention.parameters);
    }

    /** Ensure steps have unique, positive order numbers and non‑empty actions. */
    private static validateSteps(steps: Step[]): void {
        const orderSet = new Set<number>();
        for (const step of steps) {
            if (!Number.isInteger(step.order) || step.order <= 0) {
                throw new Error(`Step order must be a positive integer (found ${step.order}).`);
            }
            if (orderSet.has(step.order)) {
                throw new Error(`Duplicate step order detected: ${step.order}.`);
            }
            orderSet.add(step.order);
            if (!step.action || step.action.trim() === "") {
                throw new Error(`Step with order ${step.order} has an empty action.`);
            }
        }
    }

    /** Ensure parameters have unique names and primitive values. */
    private static validateParameters(params: Parameter[]): void {
        const nameSet = new Set<string>();
        for (const p of params) {
            if (!p.name || p.name.trim() === "") {
                throw new Error("Parameter name cannot be empty.");
            }
            if (nameSet.has(p.name)) {
                throw new Error(`Duplicate parameter name detected: '${p.name}'.`);
            }
            nameSet.add(p.name);
            const v = p.value;
            const allowed = typeof v === "string" || typeof v === "number" || typeof v === "boolean";
            if (!allowed) {
                throw new Error(`Parameter '${p.name}' has unsupported value type.`);
            }
        }
    }

    /** Deterministic JSON representation (sorted keys) for hashing or storage. */
    public toJSON(): string {
        const obj: Intervention = {
            id: this.id,
            title: this.title,
            description: this.description,
            steps: this.steps.map(s => ({ ...s })), // shallow copy
            parameters: this.parameters.map(p => ({ ...p })),
            replicationGuidelines: this.replicationGuidelines,
        };
        // JSON.stringify already respects insertion order; we have sorted arrays.
        return JSON.stringify(obj);
    }

    /** Human‑readable Markdown rendering of the intervention. */
    public toMarkdown(): string {
        const lines: string[] = [];
        lines.push(`# ${escapeMarkdown(this.title)}`);
        lines.push(`**ID:** ${escapeMarkdown(this.id)}`);
        lines.push("");
        lines.push(`## Description`);
        lines.push(escapeMarkdown(this.description));
        lines.push("");
        lines.push(`## Parameters`);
        if (this.parameters.length === 0) {
            lines.push("_None_");
        } else {
            lines.push("| Name | Value |");
            lines.push("| ---- | ----- |");
            for (const p of this.parameters) {
                lines.push(`| ${escapeMarkdown(p.name)} | ${escapeMarkdown(String(p.value))} |`);
            }
        }
        lines.push("");
        lines.push(`## Steps`);
        for (const step of this.steps) {
            lines.push(`**${step.order}. ${escapeMarkdown(step.action)}**`);
            if (step.details) {
                lines.push(`\n${escapeMarkdown(step.details)}\n`);
            }
        }
        if (this.replicationGuidelines) {
            lines.push("");
            lines.push(`## Replication Guidelines`);
            lines.push(escapeMarkdown(this.replicationGuidelines));
        }
        return lines.join("\n");
    }

    /** Deep equality check (order‑insensitive for steps/parameters because they are sorted internally). */
    public equals(other: Intervention): boolean {
        return this.toJSON() === new InterventionTemplate(other).toJSON();
    }

    /** Simple deterministic 32‑bit hash (djb2) over the canonical JSON string. */
    public hash(): number {
        const json = this.toJSON();
        let hash = 5381;
        for (let i = 0; i < json.length; i++) {
            hash = ((hash << 5) + hash) ^ json.charCodeAt(i); // hash * 33 ^ c
            hash = hash >>> 0; // force unsigned 32‑bit
        }
        return hash;
    }
}

/** Utility: deep copy of an array of plain objects (no functions). */
function deepCopyArray<T>(arr: T[]): T[] {
    return arr.map(item => JSON.parse(JSON.stringify(item)));
}

/** Escape Markdown special characters to avoid rendering issues. */
function escapeMarkdown(text: string): string {
    return text.replace(/[\\`*_{}[\]()#+\-.!]/g, '\\$&');
}
