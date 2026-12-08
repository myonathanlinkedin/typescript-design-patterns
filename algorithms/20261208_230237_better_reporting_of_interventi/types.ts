export interface Step {
    /** The sequential order of the step within the intervention. Must be a positive integer. */
    order: number;
    /** A concise description of the action to be performed. */
    action: string;
    /** Optional free‑form details or notes for the step. */
    details?: string;
}

export interface Parameter {
    /** Name of the parameter (must be unique within an intervention). */
    name: string;
    /** Value of the parameter – limited to primitive JSON types for reproducibility. */
    value: string | number | boolean;
}

export interface Intervention {
    /** Globally unique identifier (e.g., UUID or deterministic hash). */
    id: string;
    /** Human‑readable title of the intervention. */
    title: string;
    /** Full description of the purpose and context. */
    description: string;
    /** Ordered list of steps that constitute the intervention. */
    steps: Step[];
    /** List of key‑value parameters that control the intervention. */
    parameters: Parameter[];
    /** Optional guidelines that aid replication of the intervention. */
    replicationGuidelines?: string;
}
