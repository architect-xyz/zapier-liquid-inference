'use strict'

const { BASE_URL } = require('./lib/api')

const test = async (z) => {
  const response = await z.request({ url: `${BASE_URL}/exchange/limits` })
  const limits = response.data
  if (limits.access !== 'spend') {
    throw new z.errors.Error(
      `This key has the ${limits.access} scope, and it cannot send requests. ` +
        'Make a key with the spend scope.',
      'key_cannot_spend',
      403
    )
  }
  return limits
}

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'api_key',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'A key with the **spend** scope, which starts with `sk-architect-`. ' +
        'Make one on the [API keys page](https://inference.ai.exchange/keys). ' +
        'To limit what Zapier can spend, set a spend limit on the key.',
    },
  ],
  test,
  connectionLabel: (z, bundle) => bundle.inputData.workspace,
}
