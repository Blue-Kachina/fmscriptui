#!/usr/bin/env node
// Vendors FileMaker language data from the two sister repos, then regenerates the highlighters' name lists:
//
//   --catalogue <path>       fmscriptinventory's export/fm-calc-catalogue.json  -> data/fm-calc-catalogue.json
//   --fmcuttingboard <path>  an FMCuttingBoard checkout: its golden lexer cases and sample .fmcalc files
//                            -> test/fixtures/golden-lexer-cases.json, test/fixtures/fmcalc/
//
// Usage (from the repo root; either flag may be given alone):
//   node tools/sync-upstream.mjs --catalogue ../fmscriptinventory/export/fm-calc-catalogue.json \
//                                --fmcuttingboard ../FmCuttingBoard
//
// Review the diff before committing. Schema validation of the catalogue lives upstream (FMCuttingBoard's
// sync-calc-catalogue.mjs runs it against fm-calc-catalogue.schema.json); this only checks what the
// generator relies on, plus the same "made from committed code" and licensing guards.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogueTarget = join(repoRoot, 'data', 'fm-calc-catalogue.json');
const goldenTarget = join(repoRoot, 'test', 'fixtures', 'golden-lexer-cases.json');
const fmcalcTarget = join(repoRoot, 'test', 'fixtures', 'fmcalc');

const { values } = parseArgs({ options: { catalogue: { type: 'string' }, fmcuttingboard: { type: 'string' } } });
if (!values.catalogue && !values.fmcuttingboard) {
    console.error('Usage: node tools/sync-upstream.mjs [--catalogue <fm-calc-catalogue.json>] [--fmcuttingboard <checkout>]');
    process.exit(2);
}

function fail(message) {
    console.error(message);
    process.exit(1);
}

function gitHead(dir) {
    const git = spawnSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
    return git.status === 0 ? git.stdout.trim() : null;
}

if (values.catalogue) {
    const catalogue = JSON.parse(readFileSync(values.catalogue, 'utf8'));
    if (catalogue.schemaVersion !== 'fm-calc-catalogue/v1') {
        fail(`Unsupported catalogue schemaVersion ${JSON.stringify(catalogue.schemaVersion)}; expected "fm-calc-catalogue/v1".`);
    }
    if (catalogue.generator?.dirty !== false) {
        fail('Refusing to vendor an export made from uncommitted changes (generator.dirty is not false).');
    }
    for (const key of ['functions', 'getConstants', 'constants']) {
        const bad = (catalogue[key] ?? null)?.filter?.((x) => typeof x?.name !== 'string' || !x.name);
        if (!bad || bad.length > 0) fail(`Catalogue "${key}" must be an array of entries with a non-empty "name".`);
    }
    // Licensing guard (same rule as FMCuttingBoard): summaries must be our own short words, never pasted help text
    const long = [...catalogue.functions, ...catalogue.getConstants].filter((x) => (x.summary ?? '').length > 300);
    if (long.length > 0) fail(`Summaries over 300 characters (copied help text?): ${long.map((x) => x.name).join(', ')}`);

    mkdirSync(dirname(catalogueTarget), { recursive: true });
    writeFileSync(catalogueTarget, JSON.stringify(catalogue, null, 2) + '\n');
    console.log(
        `Vendored ${catalogue.functions.length} functions, ${catalogue.getConstants.length} Get() constants, ` +
            `${catalogue.constants.length} constants (FileMaker ${catalogue.documentedFileMakerVersion}, ` +
            `${catalogue.generator.repo}@${catalogue.generator.commit.slice(0, 7)}) to ${relative(repoRoot, catalogueTarget)}`,
    );

    const generate = spawnSync(process.execPath, [join(repoRoot, 'tools', 'generate-calc-names.mjs')], { stdio: 'inherit' });
    if (generate.status !== 0) process.exit(generate.status ?? 1);
}

if (values.fmcuttingboard) {
    const upstream = resolve(values.fmcuttingboard);
    const commit = gitHead(upstream);
    const casesPath = 'shared/fixtures/golden/cases.json';
    const { lexer } = JSON.parse(readFileSync(join(upstream, casesPath), 'utf8'));
    if (!Array.isArray(lexer) || lexer.length === 0) fail(`No "lexer" cases found in ${casesPath}.`);

    mkdirSync(dirname(goldenTarget), { recursive: true });
    writeFileSync(
        goldenTarget,
        JSON.stringify(
            {
                about:
                    'Vendored from FMCuttingBoard by tools/sync-upstream.mjs; do not edit by hand. Each case lists the ' +
                    'non-whitespace tokens of "calc" as TYPE:text. test/lexer.test.js runs them against src/filemaker-lexer.js.',
                source: { repo: 'Blue-Kachina/fmcuttingboard', path: casesPath, commit },
                cases: lexer,
            },
            null,
            2,
        ) + '\n',
    );
    console.log(`Vendored ${lexer.length} golden lexer cases to ${relative(repoRoot, goldenTarget)}`);

    const fixtureDir = join(upstream, 'shared', 'fixtures', 'fmcalc');
    const fixtures = readdirSync(fixtureDir).filter((name) => name.endsWith('.fmcalc'));
    rmSync(fmcalcTarget, { recursive: true, force: true });
    mkdirSync(fmcalcTarget, { recursive: true });
    for (const name of fixtures) copyFileSync(join(fixtureDir, name), join(fmcalcTarget, name));
    console.log(`Vendored ${fixtures.length} .fmcalc samples to ${relative(repoRoot, fmcalcTarget)}`);
}
