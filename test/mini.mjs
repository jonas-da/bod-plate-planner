let failed = 0;
export async function test(name, fn) {
  try { await fn(); console.log('ok  -', name); }
  catch (e) { failed++; console.log('FAIL-', name, '\n   ', e.message); }
}
process.on('exit', () => { if (failed) { console.log(failed + ' failed'); process.exitCode = 1; } else console.log('all passed'); });
