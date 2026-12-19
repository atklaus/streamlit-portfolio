import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../../workers/public_r2/src/index.js';

test('release selection and rollback leave docs, old uploads and health routes independent', async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async request=>{
    calls.push(request);
    return new Response('ok');
  });
  const env={APP_ORIGIN:'https://legacy.example', PUBLIC_BUCKET:{get:async key=>({body:key,writeHttpMetadata(){}})}};
  const send=(path,init,host='databuilds.dev')=>worker.fetch(new Request('https://'+host+path,init),env);
  assert.equal(await (await send('/')).text(),'index.html');
  assert.equal((await send('/app/')).status,200);
  assert.equal(calls.at(-1).url,'https://legacy.example/app/');
  env.REACT_ORIGIN='https://candidate.example';
  await send('/work?tag=1');
  assert.equal(calls.at(-1).url,'https://candidate.example/work?tag=1');
  await send('/api/v1/landscape/classify?private=1',{method:'POST',body:'bytes',headers:{cookie:'session=x'}});
  assert.equal(calls.at(-1).url,'https://candidate.example/api/v1/landscape/classify');
  assert.equal(calls.at(-1).headers.get('cookie'),null);
  assert.equal(await calls.at(-1).text(),'bytes');
  assert.equal(await (await send('/dbt_docs/latest/index.html',{},'public.databuilds.dev')).text(),'dbt_docs/latest/index.html');
  env.REACT_ORIGIN='https://databuilds.dev';
  assert.equal((await send('/')).status,502);
  delete env.REACT_ORIGIN;
  assert.equal(await (await send('/')).text(),'index.html');
  await send('/app/_stcore/health');
  assert.equal(calls.at(-1).url,'https://legacy.example/app/_stcore/health');
  await send('/app/_stcore/stream',{headers:{upgrade:'websocket'}});
  assert.equal(calls.at(-1).headers.get('upgrade'),'websocket');
});
