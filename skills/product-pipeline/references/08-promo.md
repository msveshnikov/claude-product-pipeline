# Promo: vertical videos

A video of 35 to 50 seconds, 1080×1920, goes to YouTube Shorts, Instagram Reels, Threads and TikTok. In the author's experience such a video of a new product finds some 500 to 1000 viewers in each place without any followers or money. Some find ten, one in ten finds far more. So: one good video now, then a new one every week with another first second.

## The story decides

1. **0 to 2 s: the hook.** The very first frame carries it, without a logo or a fade: a question people answer in their head ("How many calories are in this plate?"), a wrong belief, a mess everybody knows. If it would not stop your own thumb, write ten more.
2. **2 to 8 s: the tension.** A guess, a number that grows, the old painful way.
3. **8 to 30 s: the magic moment**, with real screens. Input, result, then two or three more uses, quicker and quicker. One thought per scene, a change every 2 to 4 seconds.
4. **Last 5 s: name and address**, big and long enough to read twice. Links under the video cannot be clicked in most places, so the picture must say where to go.

Show only what the product really does. No invented numbers, reviews or customers.

Write three different hooks with scripts, choose with the person, then make one.

## Make it

```bash
cd android && ./gradlew :preview:shots && cd .. && bun run build && bun store/graphics.mjs   # real screens → promo/src
bun promo/render.mjs preview        # plays at http://localhost:4400
bun promo/render.mjs sheet          # one picture, a frame of every second
bun promo/render.mjs video          # promo/out/story.mp4
```

`promo/story.js` says what comes when. Scenes: `hook`, `count`, `type`, `phone`, `list`, `duo`, `end`; new kinds go into `KINDS` in `promo/index.html`. Everything is computed from the time `t`, so every render is identical. A scene with a picture behind it: `back: 'photo.jpg'` from `promo/src`.

Rules learned the hard way:
- Titles in the upper third. The bottom 400 and the right 130 pixels are covered by buttons and captions of the platforms.
- At most seven words on the screen at a time. Many people watch without sound: the video must work silent.
- Cuts on the beat: with 120 beats a minute every half second is one.
- Look at the sheet before every full render and at single frames around fast moments (`stills 9.1 9.3 9.5`).

**Pictures** (food, places, people): from an image generator if the person has one connected, in 9:16, or their own photos. Ask before spending: a picture costs cents, a generated video clip dollars. Often one picture with a slow zoom is enough. No real people without their consent, no brands.

**Voice** makes it stronger. A text-to-speech service with a lively voice (ElevenLabs or another), one file per scene into `promo/src/voice`, 2.3 words per second. Then `voice: [{ at: 0.1, file: 'voice/01.mp3' }, …]`. The script refuses phrases that overlap. Find silence at the start of a file with `ffmpeg -i f.mp3 -af silencedetect=n=-40dB:d=0.1 -f null -`, so that words hit their scene. The music steps back by itself.

**Music**: without a file the engine plays its own simple beat, free of any rights. Better: a track from a music generator whose plan allows commercial use, 120 beats a minute, `music: 'music.mp3'`. No hits from the charts: the video gets muted.

**Languages**: copy `story.js` to `story.es.js`, translate titles, voice and pictures, `--story story.es.js`. A separate upload for each language.

Show the finished video to the person before posting. Watch it yourself as a sheet and listen by numbers: `ffmpeg -i story.mp4 -af ebur128 -f null -` should end near −14 LUFS.

## Post it

The person signs in; you fill everything in, show the final state, and press publish after their yes. Details of file uploads: [10-browser.md](10-browser.md).

| | Where | Text |
|---|---|---|
| YouTube | studio.youtube.com, Create, Upload | Title up to 100 characters that repeats the hook, with `#Shorts`; the address in the first line of the description; "not made for children"; public. Open the video's edit page again and check that it was saved |
| Instagram | instagram.com, Create, Reel | Size "original" or 9:16, two sentences, address, 3 to 5 fitting tags; also "link in the profile" |
| Threads | threads.net, new post | Post like a person: one sentence about why you made it, then the video. Questions bring answers |
| TikTok | tiktok.com/tiktokstudio/upload | Short caption, 3 to 5 tags. Switch on "Disclose commercial content, Your brand" for your own product |

Content made by AI that looks real must be marked as such (each platform has a switch). First post on one day in all four places, at an hour when the audience is awake. Do not post the same file twice in one place.

Then the profile: name, picture, one sentence, link to the product. Answer the first comments within a day: you draft, the person says yes.

## Learn

After two and seven days write into `docs/promo.md`: views, how many stayed after 3 seconds, watch time, visits and sign-ups on the site from that day. Weak start: another hook for the same video. Good start but people leave: cut the middle. Views but no visits: show the product earlier and the address longer. Repeat what works in five variations.

**Done when** the video is public in the places the person chose, and the links are in `docs/promo.md`.
