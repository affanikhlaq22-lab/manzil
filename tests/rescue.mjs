import assert from 'node:assert/strict'
import { submit, expire, check, vans } from '../src/rescue.ts'
let s = submit('Van 7 kharab hai, 12 log wait kar rahe hain.', 0)
assert.equal(s.status, 'details')
s = submit('near Numaish', 1, s)
assert.equal(s.status, 'review')
assert.deepEqual(vans.filter((v) => !check(v, s.report).length).map((v) => v.id), ['Van 12'])
assert.equal(expire(s, 999999).status, 'unresolved')
assert.equal(submit('Van 7 kharab near X, 40 log', 0).status, 'unresolved')
assert.equal(submit('Numaish', 2, submit('Van 7 kharab hai, 12 log wait kar rahe hain.', 0)).report.place, 'Numaish')
assert.equal(submit('12', 2, submit('Van 7 kharab near Numaish', 0)).status, 'review')
console.log('rules PASS')
