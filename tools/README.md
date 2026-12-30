# Publishing a finished video to the website

`publish-video.mjs` uploads one video with the prompt that made it and the prompt's price.

```
node tools/publish-video.mjs video.json --check   # checks the file, sends nothing
node tools/publish-video.mjs video.json           # publishes
```

`video.json` (file paths are relative to it):

```json
{
  "id": "godan-part-1",
  "video": "godan-part-1.mp4",
  "title": "Hori ki gaay",
  "description": "Godan, part 1",
  "prompt": "The full prompt that made this video",
  "promptTeaser": "Optional line shown before buying",
  "priceRupees": 49,
  "accessType": "free",
  "series": {
    "title": "Godan",
    "synopsis": "Needed only the first time",
    "genre": "Drama",
    "language": "Hindi",
    "aiTools": ["Tool name"],
    "cover": "godan-cover.jpg"
  }
}
```

- `id` identifies the video for good. Running the same `id` again never publishes it twice, and never changes the published one.
- `priceRupees` is 0 (free) or 29 to 999.
- Episode numbers are given automatically. Size and length come from `ffprobe`, or from `width`, `height` and `durationSec` in the file.
- A new series is hidden until it is approved once in the admin panel. Later videos in it appear at once.
- The result has a `path`, such as `/series/...?ep=...`. Add it to the website address for a link to that exact video.

## Settings

On the API: `PUBLISH_KEY` (32 or more random characters) and `PUBLISH_CREATOR_EMAIL` (an approved creator account).
The key can only list that creator's series, create a series and upload a video. To cut it off, change it on the API.

Where the tool runs: `STORYLOOM_API_URL` and `PUBLISH_KEY`. In a Claude cloud environment, save the key as a network
secret for the API's address, sent in the `X-Publish-Key` header. Then set `PUBLISH_KEY` to any placeholder and
`NODE_USE_ENV_PROXY=1`, and the real key is never visible there.
