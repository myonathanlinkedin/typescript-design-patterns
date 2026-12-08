import { Intervention, Step, Parameter } from "./types";
import { InterventionTemplate } from "./engine";
import * as assert from "assert";

/* ---------- Helper to create a minimal valid intervention ---------- */
function makeValidIntervention(overrides?: Partial<Intervention>): Intervention {
    const base: Intervention = {
        id: "intv-001",
        title: "Sample Intervention",
        description: "A demonstration of the InterventionTemplate class.",
        steps: [
            { order: 1, action: "Initialize system", details: "Set all flags to false." },
            { order: 2, action: "Apply configuration", details: "Load config from file." },
            { order: 3, action: "Run test suite" },
        ],
        parameters: [
            { name: "timeout", value: 30 },
            { name: "verbose", value: true },
        ],
        replicationGuidelines: "Run on a clean environment with Node.js v14+.",
    };
    return { ...base, ...overrides };
}

/* ---------- Unit Tests ---------- */
function runTests(): void {
    // 1. Successful construction with full data
    const valid = makeValidIntervention();
    const tmpl = new InterventionTemplate(valid);
    assert.strictEqual(tmpl.id, valid.id);
    assert.strictEqual(tmpl.title, valid.title);
    assert.strictEqual(tmpl.steps.length, 3);
    assert.strictEqual(tmpl.parameters.length, 2);

    // 2. Steps are automatically sorted by order
    const shuffledSteps: Step[] = [
        { order: 3, action: "Run test suite" },
        { order: 1, action: "Initialize system" },
        { order: 2, action: "Apply configuration" },
    ];
    const shuffled = makeValidIntervention({ steps: shuffledSteps });
    const tmplShuffled = new InterventionTemplate(shuffled);
    assert.deepStrictEqual(tmplShuffled.steps.map(s => s.order), [1, 2, 3]);

    // 3. Duplicate step order throws
    const dupSteps = [
        { order: 1, action: "A" },
        { order: 1, action: "B" },
    ];
    assert.throws(() => new InterventionTemplate(makeValidIntervention({ steps: dupSteps })), /Duplicate step order/);

    // 4. Invalid step order (non‑positive) throws
    const badOrder = [{ order: 0, action: "Zero order" }];
    assert.throws(() => new InterventionTemplate(makeValidIntervention({ steps: badOrder })), /positive integer/);

    // 5. Empty action throws
    const emptyAction = [{ order: 1, action: "   " }];
    assert.throws(() => new InterventionTemplate(makeValidIntervention({ steps: emptyAction })), /empty action/);

    // 6. Duplicate parameter name throws
    const dupParams: Parameter[] = [
        { name: "alpha", value: 1 },
        { name: "alpha", value: 2 },
    ];
    assert.throws(() => new InterventionTemplate(makeValidIntervention({ parameters: dupParams })), /Duplicate parameter name/);

    // 7. Unsupported parameter value type throws
    const badParam = [{ name: "obj", value: { a: 1 } as any }];
    assert.throws(() => new InterventionTemplate(makeValidIntervention({ parameters: badParam })), /unsupported value type/);

    // 8. Equality check (deep)
    const clone = makeValidIntervention();
    const tmplClone = new InterventionTemplate(clone);
    assert.ok(tmpl.equals(clone));
    assert.ok(tmpl.equals(tmplClone));

    // 9. Hash stability
    const h1 = tmpl.hash();
    const h2 = tmplClone.hash();
    assert.strictEqual(h1, h2, "Hash must be deterministic and equal for identical content");

    // 10. Markdown rendering contains expected sections
    const md = tmpl.toMarkdown();
    assert.ok(md.includes(`# ${tmpl.title}`));
    assert.ok(md.includes(`**ID:** ${tmpl.id}`));
    assert.ok(md.includes(`## Parameters`));
    assert.ok(md.includes(`## Steps`));
    assert.ok(md.includes(`## Replication Guidelines`));

    // 11. Missing required fields throw
    assert.throws(() => new InterventionTemplate({}), /must have an 'id'/);
    assert.throws(() => new InterventionTemplate({ id: "x" }), /must have a 'title'/);
    assert.throws(() => new InterventionTemplate({ id: "x", title: "t" }), /must have a 'description'/);
    assert.throws(() => new InterventionTemplate({ id: "x", title: "t", description: "d" }), /must have a 'steps' array/);
    assert.throws(() => new InterventionTemplate({ id: "x", title: "t", description: "d", steps: [] }), /must have a 'parameters' array/);

    console.log("All tests passed.");
}

/* ---------- Demo ---------- */
function demo(): void {
    const demoIntervention = makeValidIntervention({
        id: "demo-2023",
        title: "Data Collection Protocol",
        description: "Collect sensor data under controlled temperature conditions.",
        steps: [
            { order: 1, action: "Calibrate sensors", details: "Use standard calibration routine." },
            { order: 2, action: "Set temperature to 22°C" },
            { order: 3, action: "Start recording", details: "Record for 60 minutes." },
            { order: 4, action: "Stop recording" },
            { order: 5, action: "Store data", details: "Save as CSV in /data folder." },
        ],
        parameters: [
            { name: "samplingRate", value: 1000 },
            { name: "durationMinutes", value: 60 },
            { name: "temperatureC", value: 22 },
        ],
        replicationGuidelines: "Use the same sensor model (XYZ-100) and firmware v2.1. Ensure the lab room is insulated.",
    });

    const tmpl = new InterventionTemplate(demoIntervention);
    console.log("\n--- Markdown Representation ---\n");
    console.log(tmpl.toMarkdown());
    console.log("\n--- Deterministic Hash ---");
    console.log(tmpl.hash());
}

/* ---------- Execute ---------- */
runTests();
demo();
