import test from 'node:test'
import assert from 'node:assert/strict'
import {memoryText} from './memoryText.js'

test('memory commands remove only a single enclosing pair of quotes',()=>{
  assert.equal(memoryText(' "fact" '),'fact')
  assert.equal(memoryText("'fact'"),'fact')
  assert.equal(memoryText('"a" and "b"'),'"a" and "b"')
  assert.equal(memoryText("'"),"'")
  assert.equal(memoryText('""'),'')
})
