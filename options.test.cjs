const test=require('node:test')
const assert=require('node:assert/strict')
const compile=require('./compile-options.cjs'),choose=require('./choose.cjs')
test('one compilation supports multiple observations with no rescan',async()=>{
 const replies=[.9,.1,.9,.15,.85,.8,.2]
 const model={ask:async()=>({yes:replies.shift()})}
 const {options}=await compile(model,'Report upload status as complete or pending',['complete','left','pending'],s=>'Is the upload '+s+'?')
 assert.deepEqual(options.map(o=>o.id),['complete','pending'])
 assert.equal((await choose(model,'Still sending',options)).id,'pending')
 assert.equal((await choose(model,'Upload finished',options)).id,'complete')
 assert.equal(replies.length,0)
})
test('ambiguous choices abstain and invalid scores are rejected',async()=>{
 const options=['north','south'].map(id=>({id,question:'Moving '+id+'?'}))
 assert.equal((await choose({ask:async()=>({yes:.5})},'Stationary',options)).id,null)
 await assert.rejects(choose({ask:async()=>({yes:NaN})},'Moving',options))
 await assert.rejects(compile({},'task',['a','a'],String))
})
