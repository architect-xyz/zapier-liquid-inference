'use strict'

const {
  BASE_URL,
  capField,
  exchangeRules,
  receipt,
  receiptOutputFields,
  receiptSample,
} = require('../lib/api')

// The exchange does not keep images, and the link of a provider can expire,
// so the step copies the image to Zapier's file storage.
const stash = (z, image) => {
  const mediaType = image.media_type || 'image/png'
  if (image.b64_json) {
    const extension = mediaType.split('/')[1] || 'png'
    return z.stashFile(
      Buffer.from(image.b64_json, 'base64'),
      undefined,
      `image.${extension}`,
      mediaType
    )
  }
  return z.stashFile(z.request({ url: image.url, raw: true }))
}

const perform = async (z, bundle) => {
  const { model, prompt, size } = bundle.inputData
  const response = await z.request({
    method: 'POST',
    url: `${BASE_URL}/images/generations`,
    body: {
      model,
      prompt,
      n: 1,
      ...(size ? { size } : {}),
      ...exchangeRules(bundle.inputData),
    },
  })
  const body = response.data
  const image = (body.data && body.data[0]) || {}
  if (!image.b64_json && !image.url) {
    throw new z.errors.Error('The provider returned no image.', 'no_image', response.status)
  }
  return {
    file: await stash(z, image),
    media_type: image.media_type || null,
    revised_prompt: image.revised_prompt || null,
    ...receipt(body, response),
  }
}

module.exports = {
  key: 'generate_image',
  noun: 'Image',
  display: {
    label: 'Generate Image',
    description: 'Generates an image from a text prompt.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'model',
        label: 'Model',
        required: true,
        dynamic: 'image_models.id.id',
      },
      {
        key: 'prompt',
        label: 'Prompt',
        type: 'text',
        required: true,
      },
      {
        key: 'size',
        label: 'Size',
        required: false,
        helpText:
          'The size in pixels, such as `1024x1024`. Leave it empty to use the default size of the provider.',
      },
      capField,
    ],
    sample: {
      file: 'https://zapier-dev-files.s3.amazonaws.com/cli-platform/image.png',
      media_type: 'image/png',
      revised_prompt: null,
      ...receiptSample,
    },
    outputFields: [
      { key: 'file', label: 'Image', type: 'file' },
      { key: 'media_type', label: 'Media Type', type: 'string' },
      { key: 'revised_prompt', label: 'Revised Prompt', type: 'string' },
      ...receiptOutputFields,
    ],
  },
}
