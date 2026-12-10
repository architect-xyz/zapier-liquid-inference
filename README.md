# Architect Inference for Zapier

This is the source of the Architect Inference integration for
[Zapier](https://zapier.com). A Zap can use it to generate text, images,
embeddings and transcripts with [Architect Inference](https://architect.co/inference/),
with a price cap on each step.

Architect Inference sends each request to one of many AI model providers. It
has an OpenAI-compatible API at `https://router.inference.ai.exchange/v1`.

## Actions

| Action           | What it does                                           | Output                                         |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------- |
| Send Prompt      | Sends a prompt to a text model and returns the answer. | The answer, the token counts and the receipt   |
| Generate Image   | Generates an image from a text prompt.                 | The image as a file, and the receipt           |
| Create Embedding | Creates a vector for a text.                           | The vector as one JSON value, and the receipt  |
| Transcribe Audio | Converts the speech in an audio file to text.          | The transcript, the audio seconds, the receipt |

The receipt is the job ID, the provider, the charge in USD and the price cap.
Each action has an optional **Price Cap (USD)**. A step does not cost more than
the cap.

## Connect

1. Make an API key with the **spend** scope on the
   [API keys page](https://inference.ai.exchange/keys).
2. Set a spend limit on the key. The limit applies to every Zap that uses the
   key.
3. In Zapier, add a step with Architect Inference, and paste the key.

The connection has the name of the workspace of the key. The integration
refuses a key that cannot spend.

## Limits

- Zapier stops a step after 30 seconds. A slow model or a large image can take
  longer. The provider can finish the job after Zapier stops the step, and you
  pay for that job. Use the price cap and the spend limit of the key.
- A Zap that runs a step again sends a new request, and you pay for it again.
- Transcribe Audio gives the exchange the link of the Zapier file. The exchange
  reads the audio from that link. It reads WAV, FLAC, MP3, Ogg, WebM, M4A and
  AAC, up to 25 MB and two hours.

## Develop

You need Node 22.

```bash
npm ci
npm test                 # the steps against a fake router
npm run validate         # Zapier's own checks
```

The tests in `test/` replace the router and Zapier's file storage with fakes.

## Contribute

This repository is a copy of the source, which is not public. Each change comes
from the source. Open an issue or a pull request here. A maintainer applies an
accepted change in the source, and the next copy includes it. Do not expect a
merge of the pull request itself.

## License

MIT. See [LICENSE](LICENSE).
