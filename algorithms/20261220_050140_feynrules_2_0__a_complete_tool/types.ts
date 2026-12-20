/**
 * FeynRules 2.0 — Tree-level phenomenology core data model.
 *
 * This module defines the algebraic and combinatorial structures required to
 * represent a renormalizable quantum field theory at tree level:
 *   - Lorentz / Dirac algebra (gamma matrices, metric, spinor indices)
 *   - Field content (particles, antiparticles, spin, charge)
 *   - Interaction vertices (Lagrangian terms with tensor structure)
 *   - Feynman rules (propagators, vertex factors, symmetry factors)
 *   - Tree-level diagrams (topology, momentum flow, spinor chains)
 *   - Amplitude assembly (spinor-helicity, color, coupling bookkeeping)
 *
 * All types are pure data (no side effects) to guarantee referential
 * transparency and deterministic serialization.
 */

// ---------------------------------------------------------------------------
// 1. Lorentz / Dirac algebra
// ---------------------------------------------------------------------------

/** 4x4 matrix over complex numbers, row-major. */
export type Matrix4 = number[][]; // [row][col], each entry is a real number;
// For complex entries we store [re, im] pairs.

/** Complex number as a pair [re, im]. */
export type Complex = [number, number];

/** 4x4 complex matrix. */
export type ComplexMatrix4 = Complex[][];

/**
 * Dirac gamma matrices in the chiral (Weyl) representation.
 * gamma^mu for mu = 0..3.
 */
export interface GammaAlgebra {
  gamma: ComplexMatrix4[]; // gamma[0..3]
  gamma5: ComplexMatrix4;
  metric: ComplexMatrix4; // Minkowski metric diag(1,-1,-1,-1)
}

// ---------------------------------------------------------------------------
// 2. Field content
// ---------------------------------------------------------------------------

export type Spin = 0 | 0.5 | 1;

export type FieldKind = "scalar" | "fermion" | "vector" | "gauge";

export interface Field {
  id: string;
  name: string;
  spin: Spin;
  kind: FieldKind;
  /** Electric charge in units of e (can be fractional). */
  charge: number;
  /** Color representation: 1 = singlet, 3 = fundamental, 8 = adjoint. */
  colorRep: 1 | 3 | 8;
  /** Whether this field is its own antiparticle. */
  isSelfConjugate: boolean;
  /** Mass in GeV. */
  mass: number;
}

// ---------------------------------------------------------------------------
// 3. Interaction vertices
// ---------------------------------------------------------------------------

/**
 * A single term in the interaction Lagrangian.
 *
 * `fields` lists the fields participating, with a sign convention:
 *   +1 = field (particle), -1 = conjugate (antiparticle).
 *
 * `coupling` is the complex coupling constant.
 * `tensorStructure` encodes the Lorentz / Dirac structure as a symbolic tag
 * so the engine can dispatch to the correct vertex factor.
 */
export type TensorTag =
  | "scalar"
  | "fermion-scalar"
  | "fermion-vector"
  | "vector-vector"
  | "vector-vector-vector"
  | "vector-vector-vector-vector"
  | "fermion-fermion-scalar"
  | "fermion-fermion-vector";

export interface Vertex {
  id: string;
  /** Ordered list of (fieldId, sign) pairs. */
  fields: Array<{ fieldId: string; sign: 1 | -1 }>;
  coupling: Complex;
  tensor: TensorTag;
  /** Symmetry factor (1 / n! for identical fields). */
  symmetryFactor: number;
  /** Optional label for readability. */
  label?: string;
}

// ---------------------------------------------------------------------------
// 4. Feynman rules
// ---------------------------------------------------------------------------

export interface Propagator {
  fieldId: string;
  /** Momentum-space propagator numerator (for fermions: /p + m). */
  numerator: "scalar" | "fermion" | "vector";
  mass: number;
}

export interface FeynmanRule {
  vertex: Vertex;
  /** The vertex factor i * coupling * tensor (as a symbolic tag). */
  factor: Complex;
  symmetryFactor: number;
}

// ---------------------------------------------------------------------------
// 5. Tree-level diagram topology
// ---------------------------------------------------------------------------

/**
 * A directed edge in the diagram: carries a momentum and a field.
 * `from` / `to` are vertex IDs.
 */
export interface Edge {
  id: string;
  fieldId: string;
  from: string;
  to: string;
  /** Momentum label (symbolic). */
  momentum: string;
  /** Whether the momentum flows from -> to. */
  direction: 1 | -1;
}

/**
 * A tree-level diagram: a connected acyclic graph of vertices.
 * External legs are edges with exactly one endpoint in the vertex set.
 */
export interface Diagram {
  id: string;
  vertices: string[]; // vertex IDs
  edges: Edge[];
  /** External leg labels (momentum + field + in/out). */
  externalLegs: Array<{
    edgeId: string;
    fieldId: string;
    momentum: string;
    isIncoming: boolean;
  }>;
}

// ---------------------------------------------------------------------------
// 6. Amplitude assembly
// ---------------------------------------------------------------------------

/**
 * A spinor chain: a sequence of gamma matrices sandwiched between
 * spinors u(p) and vbar(p) or ubar(p) and v(p).
 */
export interface SpinorChain {
  /** Gamma matrix indices in order (0..3, 5 for gamma5). */
  gammaIndices: number[];
  /** Whether the chain starts with u or vbar. */
  startType: "u" | "vbar";
  /** Whether the chain ends with v or ubar. */
  endType: "v" | "ubar";
}

/**
 * A fully assembled tree-level amplitude contribution.
 */
export interface AmplitudeContribution {
  diagramId: string;
  /** Product of all vertex factors. */
  couplingProduct: Complex;
  /** Product of all propagator denominators (symbolic). */
  propagatorDenominators: string[];
  /** Spinor chains (for fermionic external legs). */
  spinorChains: SpinorChain[];
  /** Overall symmetry factor. */
  symmetryFactor: number;
  /** Momentum conservation delta (symbolic). */
  momentumConservation: string;
}

/**
 * The complete tree-level amplitude for a given process.
 */
export interface Amplitude {
  process: string;
  contributions: AmplitudeContribution[];
  /** Total number of diagrams. */
  diagramCount: number;
}

// ---------------------------------------------------------------------------
// 7. Process specification
// ---------------------------------------------------------------------------

export interface Process {
  id: string;
  name: string;
  /** Incoming particles. */
  incoming: Array<{ fieldId: string; momentum: string }>;
  /** Outgoing particles. */
  outgoing: Array<{ fieldId: string; momentum: string }>;
}

// ---------------------------------------------------------------------------
// 8. Theory model
// ---------------------------------------------------------------------------

export interface TheoryModel {
  name: string;
  fields: Field[];
  vertices: Vertex[];
  gammaAlgebra: GammaAlgebra;
}

// ---------------------------------------------------------------------------
// 9. Result / verification types
// ---------------------------------------------------------------------------

export interface VerificationResult {
  testName: string;
  passed: boolean;
  message: string;
}

export interface EngineConfig {
  /** Maximum number of diagrams to enumerate (safety bound). */
  maxDiagrams: number;
  /** Whether to include symmetry factor simplification. */
  simplifySymmetry: boolean;
}
