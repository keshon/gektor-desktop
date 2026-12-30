import test from 'node:test'
import assert from 'node:assert/strict'
import {proposalRows} from './proposal.js'

test('multi-hunk changes retain original line numbers, folds and newline markers',()=>{
  const text='--- a\n+++ a\n@@ -1,1 +1,2 @@\n one\n+two\n@@ -10,1 +11,1 @@\n-old\n+new\n\\ No newline at end of file\n'
  assert.deepEqual(proposalRows(text),[
    {kind:'context',text:'one',before:1,after:1},
    {kind:'add',text:'two',after:2},
    {kind:'fold',count:8},
    {kind:'del',text:'old',before:10},
    {kind:'add',text:'new',after:11},
    {kind:'context',text:'\\ No newline at end of file'}
  ])
})

test('incomplete hunks and non-diff evidence stay in the plain text view',()=>{
  for(const text of ['move a to b','--- a\n+++ a\n@@ -1,1 +1,1 @@\n-old\n','--- a\n+++ a\n+unexpected']){
    assert.equal(proposalRows(text),null)
  }
})
