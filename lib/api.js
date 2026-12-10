'use strict'

const { version } = require('../package.json')

// `ARCHITECT_BASE_URL` points the integration at another router, as for the
// other clients of the exchange. The router's own test of this integration
// sets it.
const BASE_URL = (
  process.env.ARCHITECT_BASE_URL || 'https://router.inference.ai.exchange/v1'
).replace(/\/+$/, '')

const USER_AGENT = `architect-inference-zapier/${version}`

// The key goes only to the router. An image link of a provider and a file of
// Zapier are on other hosts, and those hosts must not get the key.
const addApiKey = (request, z, bundle) => {
  request.headers = request.headers || {}
  if (request.url.startsWith(`${BASE_URL}/`)) {
    request.headers.Authorization = `Bearer ${bundle.authData.api_key}`
    request.headers['User-Agent'] = USER_AGENT
  }
  return request
}

// Turns a refusal of the router into an error that Zapier shows to the user.
// A refusal has the OpenAI shape: `{"error": {"message", "code", "param"}}`.
const handleErrors = (response, z) => {
  if (!response.request.url.startsWith(`${BASE_URL}/`) || response.status < 400) {
    return response
  }
  let error = {}
  try {
    error = JSON.parse(response.content).error || {}
  } catch {
    // The body is not JSON, for example the page of a proxy.
  }
  const code = error.code || `http_${response.status}`
  const message =
    error.param ?
      `${error.message || code} (${error.param})`
    : error.message || `The router returned HTTP ${response.status}.`
  if (response.status === 401) {
    throw new z.errors.ExpiredAuthError(
      `${message} Connect Architect Inference again with a valid key.`
    )
  }
  if (response.status === 429) {
    const wait = Number(response.getHeader('retry-after'))
    throw new z.errors.ThrottledError(message, Number.isFinite(wait) ? wait : 60)
  }
  throw new z.errors.Error(message, code, response.status)
}

// The `exchange` block of an answer holds the receipt of the job. A text
// transcript has no body to hold it, so the router sends it in a header.
const receipt = (body, response) => {
  let exchange = body && body.exchange
  if (!exchange && response) {
    const header = response.getHeader('x-architect-exchange')
    exchange = header ? JSON.parse(header) : undefined
  }
  const charge = (exchange && exchange.charge) || {}
  return {
    job_id: (exchange && exchange.job_id) || response?.getHeader('x-architect-job-id') || null,
    provider: (exchange && exchange.provider_slug) || null,
    charge_usd: charge.total_usd ?? null,
    cap_usd: charge.cap_usd ?? null,
  }
}

// The price cap of one request, in the `exchange` block of the body. With no
// cap, the exchange fixes one from the offer.
const exchangeRules = (inputData) =>
  inputData.cap_usd === undefined || inputData.cap_usd === null || inputData.cap_usd === '' ?
    {}
  : { exchange: { cap_usd: Number(inputData.cap_usd) } }

const capField = {
  key: 'cap_usd',
  label: 'Price Cap (USD)',
  type: 'number',
  required: false,
  helpText:
    'The most that one run of this step can cost, such as `0.05`. ' +
    'Leave it empty to let the exchange set the cap from the offer.',
}

const receiptOutputFields = [
  { key: 'job_id', label: 'Job ID', type: 'string' },
  { key: 'provider', label: 'Provider', type: 'string' },
  { key: 'charge_usd', label: 'Charge (USD)', type: 'number' },
  { key: 'cap_usd', label: 'Price Cap (USD)', type: 'number' },
]

const receiptSample = {
  job_id: 'job_01k9x2m4c8',
  provider: 'acme',
  charge_usd: 0.000804,
  cap_usd: 0.0134,
}

module.exports = {
  BASE_URL,
  addApiKey,
  capField,
  exchangeRules,
  handleErrors,
  receipt,
  receiptOutputFields,
  receiptSample,
}
