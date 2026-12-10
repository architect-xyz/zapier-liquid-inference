'use strict'

// `z.stashFile` calls Zapier's RPC service, which this test answers with nock.
process.env.ZAPIER_DEPLOY_KEY = 'test-deploy-key'
// The test fakes the default router, so a router from the shell must not apply.
delete process.env.ARCHITECT_BASE_URL

const assert = require('node:assert/strict')
const { afterEach, before, describe, it } = require('node:test')
const nock = require('nock')
const zapier = require('zapier-platform-core')

const App = require('../index')

const appTester = zapier.createAppTester(App)
const ROUTER = 'https://router.inference.ai.exchange'
const KEY = 'sk-architect-test'
const authData = { api_key: KEY }

const exchange = {
  job_id: 'job_1',
  provider_slug: 'acme',
  charge: { cap_usd: 0.01, fee_usd: 0.0001, total_usd: 0.002 },
}

// Answers the RPC call of `z.stashFile` and the upload that follows it, and
// returns the scope so a test can check that the file arrived.
const stashService = () => {
  nock('https://rpc.zapier.com')
    .post('/cli')
    .reply(200, (uri, body) => ({
      id: (typeof body === 'string' ? JSON.parse(body) : body).id,
      result: { url: 'https://files.test/', fields: { key: 'stash/image.png' } },
    }))
  return nock('https://files.test').post('/').reply(204)
}

before(() => nock.disableNetConnect())
afterEach(() => {
  const pending = nock.pendingMocks()
  nock.cleanAll()
  assert.deepEqual(pending, [], 'every expected request was sent')
})

describe('authentication', () => {
  it('labels the connection with the workspace of a spend key', async () => {
    nock(ROUTER)
      .get('/v1/exchange/limits')
      .matchHeader('authorization', `Bearer ${KEY}`)
      .reply(200, { workspace: 'acme', access: 'spend', spendable_usd: 4 })
    const limits = await appTester(App.authentication.test, { authData })
    const label = App.authentication.connectionLabel(null, { inputData: limits })
    assert.equal(label, 'acme')
  })

  it('refuses a key that cannot spend', async () => {
    nock(ROUTER).get('/v1/exchange/limits').reply(200, { workspace: 'acme', access: 'read' })
    await assert.rejects(appTester(App.authentication.test, { authData }), /spend scope/)
  })

  it('asks for a new connection when the router refuses the key', async () => {
    nock(ROUTER)
      .get('/v1/exchange/limits')
      .reply(401, { error: { message: 'Invalid API key.', code: 'invalid_api_key' } })
    await assert.rejects(appTester(App.authentication.test, { authData }), (error) => {
      assert.equal(error.name, 'ExpiredAuthError')
      assert.match(error.message, /Invalid API key/)
      return true
    })
  })
})

describe('model dropdowns', () => {
  it('asks the router for one kind', async () => {
    nock(ROUTER)
      .get('/v1/models')
      .query({ kind: 'transcription' })
      .reply(200, { data: [{ id: 'whisper-1', modality: 'transcription' }] })
    const models = await appTester(App.triggers.transcription_models.operation.perform, {
      authData,
      meta: { page: 0 },
    })
    assert.deepEqual(models, [{ id: 'whisper-1' }])
  })
})

describe('Send Prompt', () => {
  it('sends the system message, the limits and the cap, and returns the receipt', async () => {
    nock(ROUTER)
      .post('/v1/chat/completions', {
        model: 'architect.auto',
        messages: [
          { role: 'system', content: 'Be brief.' },
          { role: 'user', content: 'What is Zapier?' },
        ],
        max_tokens: 200,
        temperature: 0,
        exchange: { cap_usd: 0.05 },
      })
      .reply(200, {
        model: 'gpt-oss-120b',
        choices: [{ message: { content: 'An automation tool.' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 12, completion_tokens: 4 },
        exchange,
      })
    const result = await appTester(App.creates.send_prompt.operation.perform, {
      authData,
      inputData: {
        model: 'architect.auto',
        prompt: 'What is Zapier?',
        system: 'Be brief.',
        max_tokens: '200',
        temperature: '0',
        cap_usd: '0.05',
      },
    })
    assert.deepEqual(result, {
      content: 'An automation tool.',
      finish_reason: 'stop',
      model: 'gpt-oss-120b',
      prompt_tokens: 12,
      completion_tokens: 4,
      job_id: 'job_1',
      provider: 'acme',
      charge_usd: 0.002,
      cap_usd: 0.01,
    })
  })

  it('leaves out the fields that the user left empty', async () => {
    nock(ROUTER)
      .post('/v1/chat/completions', {
        model: 'gpt-oss-120b',
        messages: [{ role: 'user', content: 'Hi' }],
      })
      .reply(200, { choices: [{ message: { content: 'Hello' } }], exchange })
    const result = await appTester(App.creates.send_prompt.operation.perform, {
      authData,
      inputData: {
        model: 'gpt-oss-120b',
        prompt: 'Hi',
        system: '',
        max_tokens: '',
        temperature: '',
        cap_usd: '',
      },
    })
    assert.equal(result.content, 'Hello')
  })

  it('shows the reason and the parameter of a refusal', async () => {
    nock(ROUTER)
      .post('/v1/chat/completions')
      .reply(400, {
        error: {
          message: 'No offer supports this value.',
          code: 'unsupported_parameter',
          param: 'temperature',
        },
      })
    await assert.rejects(
      appTester(App.creates.send_prompt.operation.perform, {
        authData,
        inputData: { model: 'm', prompt: 'Hi', temperature: '1.5' },
      }),
      (error) => {
        assert.match(error.message, /No offer supports this value\. \(temperature\)/)
        assert.match(error.message, /unsupported_parameter/)
        return true
      }
    )
  })

  it('asks Zapier to try again later when the router limits the rate', async () => {
    nock(ROUTER)
      .post('/v1/chat/completions')
      .reply(
        429,
        { error: { message: 'Slow down.', code: 'rate_limited' } },
        { 'Retry-After': '7' }
      )
    await assert.rejects(
      appTester(App.creates.send_prompt.operation.perform, {
        authData,
        inputData: { model: 'm', prompt: 'Hi' },
      }),
      (error) => {
        assert.equal(error.name, 'ThrottledError')
        assert.equal(JSON.parse(error.message).delay, 7)
        return true
      }
    )
  })
})

describe('Generate Image', () => {
  it('stores a Base64 image as a file', async () => {
    nock(ROUTER)
      .post('/v1/images/generations', { model: 'flux-1', prompt: 'a cat', n: 1, size: '1024x1024' })
      .reply(200, {
        data: [{ b64_json: Buffer.from('png bytes').toString('base64'), media_type: 'image/png' }],
        exchange,
      })
    const upload = stashService()
    const result = await appTester(App.creates.generate_image.operation.perform, {
      authData,
      inputData: { model: 'flux-1', prompt: 'a cat', size: '1024x1024' },
    })
    assert.ok(upload.isDone())
    assert.equal(result.file, 'https://files.test/stash/image.png')
    assert.equal(result.job_id, 'job_1')
  })

  it('copies an image link without the key', async () => {
    nock(ROUTER)
      .post('/v1/images/generations')
      .reply(200, { data: [{ url: 'https://cdn.provider.test/out.png' }], exchange })
    nock('https://cdn.provider.test', { badheaders: ['authorization'] })
      .get('/out.png')
      .reply(200, 'png bytes', { 'Content-Type': 'image/png' })
    stashService()
    const result = await appTester(App.creates.generate_image.operation.perform, {
      authData,
      inputData: { model: 'flux-1', prompt: 'a cat' },
    })
    assert.equal(result.file, 'https://files.test/stash/image.png')
  })
})

describe('Create Embedding', () => {
  it('returns the vector as one JSON value', async () => {
    nock(ROUTER)
      .post('/v1/embeddings', { model: 'text-embedding-3-small', input: 'a cat' })
      .reply(200, {
        model: 'text-embedding-3-small',
        data: [{ index: 0, embedding: [0.5, -0.25] }],
        usage: { prompt_tokens: 2 },
        exchange,
      })
    const result = await appTester(App.creates.create_embedding.operation.perform, {
      authData,
      inputData: { model: 'text-embedding-3-small', input: 'a cat' },
    })
    assert.equal(result.embedding_json, '[0.5,-0.25]')
    assert.equal(result.dimensions, 2)
  })
})

describe('Transcribe Audio', () => {
  it('sends the link of the file for the exchange to fetch', async () => {
    const file = 'https://zapier.com/engine/hydrate/1/abc/'
    nock(ROUTER)
      .post('/v1/audio/transcriptions', {
        model: 'whisper-1',
        input_references: [{ type: 'audio', url: file }],
        language: 'en',
      })
      .reply(200, { text: 'Welcome.', usage: { type: 'duration', seconds: 4 }, exchange })
    const result = await appTester(App.creates.transcribe_audio.operation.perform, {
      authData,
      inputData: { model: 'whisper-1', file, language: 'en' },
    })
    assert.deepEqual(result, {
      text: 'Welcome.',
      seconds: 4,
      job_id: 'job_1',
      provider: 'acme',
      charge_usd: 0.002,
      cap_usd: 0.01,
    })
  })
})
