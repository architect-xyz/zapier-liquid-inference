'use strict'

process.env.ZAPIER_DEPLOY_KEY = process.env.ZAPIER_DEPLOY_KEY || 'live-test'

const nock = require('nock')
const zapier = require('zapier-platform-core')

const App = require('../index')

const fakeStorage = () => {
  nock('https://rpc.zapier.com')
    .persist()
    .post('/cli')
    .reply(200, (uri, body) => ({
      id: (typeof body === 'string' ? JSON.parse(body) : body).id,
      result: { url: 'https://files.test/', fields: { key: 'stash/file' } },
    }))
  nock('https://files.test').persist().post('/').reply(204)
}

const perform = (step) => {
  if (step === 'authentication') {
    return App.authentication.test
  }
  const operation = (App.triggers[step] || App.creates[step] || {}).operation
  if (!operation) {
    throw new Error(`no step named ${step}`)
  }
  return operation.perform
}

const main = async () => {
  const [step, input = '{}'] = process.argv.slice(2)
  fakeStorage()
  const appTester = zapier.createAppTester(App)
  const result = await appTester(perform(step), {
    authData: { api_key: process.env.ARCHITECT_API_KEY },
    inputData: JSON.parse(input),
    meta: { page: 0 },
  })
  if (step === 'authentication') {
    result.connection_label = App.authentication.connectionLabel(null, { inputData: result })
  }
  process.stdout.write(JSON.stringify({ result }))
}

main().catch((error) => {
  process.stdout.write(JSON.stringify({ error: { name: error.name, message: error.message } }))
  process.exitCode = 1
})
