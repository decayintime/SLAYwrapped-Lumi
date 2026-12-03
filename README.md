# SLAYwrapped for Lumiverse

> **Original extension by [wewwa](https://github.com/wewwaistyping/SLAYwrapped) ([@wewwajai](https://t.me/wewwajai)).**
> This is a **Lumiverse port** by [Decayintime](https://github.com/decayintime), made with AI help. All the credit for the idea, the slides, the counting logic and the design goes to wewwa. Please go star the original: https://github.com/wewwaistyping/SLAYwrapped

Your year in Lumiverse as a set of stories, Spotify Wrapped style: how much you wrote, who you played with most, how late you stayed up, which clichés your bots kept repeating, and which bots you dropped after three messages.

Everything is counted in your browser and no model is needed. Nothing leaves your device. The extension only pulls its official fonts from Google Fonts. If you want jokes, you can call a host: one request to the model you already have connected writes new captions and six extra slides.

<p align="center"><img src="https://raw.githubusercontent.com/wewwaistyping/SLAYwrapped/readme-media/slay-en.gif" width="320" alt="SLAYwrapped stories"></p>

## Requirements

- Lumiverse with Spindle extensions enabled. Tested on: _[fill in your Lumiverse version and device]_.
- English. The language is picked on the start screen. (The original also has Russian.)
- The slides are laid out for phones too.

## Install

In Lumiverse, open **Extensions**, choose install from URL, and paste:

```
https://github.com/decayintime/SLAYwrapped-Lumi.git
```

Then enable **SLAYwrapped** and refresh the page. If it asks for permissions, approve them.

## How to use

1. Click the gift button. It floats over the page, drag it anywhere.
2. Pick the language and the year. In January it suggests the year that just ended.
3. Optional: "Thinking blocks and tags" and "Helper bot", see [How counting works](#how-counting-works).
4. Press **Count**. On a desktop, about 570 chats take around 25 seconds. Phones read fewer chats at once and take longer.
5. The **Done** screen shows the totals and which tags were skipped. From there: **Watch**, **Call the host** or **Count again**.
6. In the stories: tap the right side for the next slide, the left side to go back, hold to pause. On a desktop, arrow keys and Space work too, Esc closes.
7. The last slide is the final card. **Save** gives you a 1080×1920 PNG. On a phone it opens the share sheet.

The count is kept in your browser, so next time the start screen offers "Open the count from &lt;date&gt;" instead of counting again. "Delete the saved count" removes it. After an update the button says the count was made by an older version: count again to get the new slides and fixes.

## What's in the review

A slide shows up only when there is something to show.

![Slides from SLAYwrapped](https://raw.githubusercontent.com/wewwaistyping/SLAYwrapped/readme-media/hero-en.png)

![More slides](https://raw.githubusercontent.com/wewwaistyping/SLAYwrapped/readme-media/more-en.png)

| Slide | What it shows |
|---|---|
| Cover | The year, how many characters you played with, your longest streak of days in a row |
| How the year began, First message of the year | Date and time of your first message this year, the character, and your first words |
| Words | How many words you and the bots wrote, and how many of them were yours |
| Pop quiz | "Who's number one?" Pick from three portraits |
| Character of the year | Messages with your top character and how many versions of the card you went through |
| Your average reply | Your reply length in tokens against the bots', and who gets your longest and shortest replies |
| Top 5 | Your five most played characters |
| Persona of the year | The persona you wrote as most, and all its looks: the most worn one big, the rest as tiles with message counts |
| Album of the year | One picture per top character plus one random. Blurred until you tap it, with a button to pick another |
| After midnight | Share of messages sent between 00:00 and 05:59 |
| Longest session | Your longest night session if you are a night owl, your longest day session otherwise |
| The year as a heartbeat | Messages per month. Hover or tap a bar to see the month's top character |
| Your busiest day | The day with the most messages and who it was with |
| Your day of the week | Messages per weekday |
| Swipes | How many times you swiped |
| Smut of the year | How many scenes got hot and with whom |
| Your type | The model that wrote most of the replies, and the sloppiest one |
| You broke character, Your OOC this year | Share of OOC messages and the requests you keep repeating |
| Bot clichés per thousand words | The bots' cliché rate against yours |
| Cliché of the year | The cliché the bots used most |
| Slop bingo | 25 classic clichés. A cell is closed at 10 uses |
| Word of the year | The word the bots used most, leaving out names, verbs, body parts, everyday prose words like "voice" or "second", adjectives and adverbs. What is left is usually a thing: a pocket, jeans, a phone |
| Dropped bots | New this year, 1 to 5 of your messages, then silence for over two weeks |
| Back to your exes | The longest break with a character you came back to, if it lasted 30 days or more |
| Final card | Top 3, six numbers, word of the year and your slop bingo score |

With the host you also get six more slides, an archetype on the final card and new captions on the slides above.

## How counting works

> **Note:** the details in this section and in "The host" were written by wewwa for SillyTavern (its tokenizer, built-in Assistant, Chat Completion / Text Completion and so on). In this Lumiverse port the equivalent behaviour may differ. When in doubt, trust what the Done screen shows you.

- **Where from.** All chats of all your character cards and all group chats, read through SillyTavern itself. Chats whose last message is older than the chosen year are not downloaded at all.
- **Which year.** A message belongs to the year by its send date.
- **Branches.** Branches repeat the messages they were made from. The same message (same character, same timestamp) is counted once.
- **Greetings.** Whatever the bot wrote before your first message in a chat is the card's greeting. It is not counted as a bot reply, its words and swipes are not counted either.
- **Card versions.** "Mira", "Mira ALT" and "Mira 2" are one character, "Mira Lund" is another. The shorter name must be the start of the longer one. Tails in capitals, numbers, anything in brackets and anything after `|` are ignored. A card for several characters ("Mira and Kai", "Mira & Kai", "Mira x Kai", "Mira/Kai", "Mira, Kai") is never merged with anyone.
- **Group chats.** Each reply goes to the character who wrote it, on top of their one-on-one chats. Your message goes to the character who answered it, or to the one who spoke before you if nobody answered. A character whose card was deleted is counted by name, without a portrait.
- **Characters of the year.** A card counts if you exchanged at least one message with it besides the greeting.
- **Words.** Only the visible text of a message is counted. Not counted: thinking blocks (`<think>`, `<thinking>` and any other non-HTML tag), trackers and status panels (tables, code blocks, boxed `div`s, lines like `Time: …` or `a | b | c`, capitalised labels like `[STEP 1:]`), and links. Reasoning that SillyTavern keeps separately is not counted. HTML formatting is stripped and the text inside it stays. The Done screen lists the tags that were cut. If your prose lives in one of them, or a tracker slipped through, name the tag under "Thinking blocks and tags" and count again.
- **Helper bot.** A card you use for pictures, edits and advice rather than roleplay. Tick it under "Helper bot": its messages count toward the totals, but it stays out of the rankings, the quiz, the month leaders, the clichés, the first message and the sessions. Cards with "helper" or "assistant" in the name are ticked as a first guess.
- **SillyTavern's built-in Assistant** is not counted at all. A card of your own that you set as the welcome-screen assistant is counted like any other.
- **Personas.** SillyTavern writes the persona's name and avatar into each of your messages. Versions of a persona are merged by name, case aside, so "Mira" and "Мира" stay two personas. A look is a distinct picture: avatar files with the same image count as one look. Messages to the helper bot are left out. The slide shows up from 30 messages.
- **Tokens.** A sample of 80 messages per side is measured to get tokens per character. On Chat Completion SillyTavern's own tokenizer for your model does it. On Text Completion it is SillyTavern's built-in Llama 3 tokenizer, so the sample never goes to your backend. If the tokenizer does not answer, the estimate is 3.35 characters per token.
- **Clichés.** 38 patterns in Russian and English: "smell of ozone", "white knuckles", "breath hitched", "a smile that didn't reach the eyes", "not X, but Y" and so on. Counted in the bots' replies and in the roleplay part of yours, per thousand words.
- **OOC.** Messages that start with `ooc` (also in Cyrillic, `оос`) or with `//`, messages written entirely in round brackets, and inserts like `(ooc …)`, `[ooc: …]`, `{ooc …}`, `[*OOC: …*]`, `**OOC:** …`, `((…))`, `[[…]]` or a line starting with `//`.
- **Smut.** Each bot reply is checked against a word list with scores, right on your device. A scene is a run of explicit replies, a new one starts after 8 quiet messages. It is a word list, so it can miss a scene or count one that wasn't there.
- **Album.** Pictures that image extensions insert into bot replies as `<img src="/user/images/…">`. Portraits come from the character cards.
- **Swipes.** Only what is saved in the chat file.

## The host

Optional. The host sends one request, two at most, to the model currently connected in SillyTavern. Your chats are not sent. The model gets a short folder:

- totals: messages, words, characters, share at night, swipes, clichés, best streak;
- the top 5 names with message counts;
- each character's signature words, the bots' repeated phrases, what the bots call you;
- the OOC requests you keep repeating.

About smut the model gets only "bed scenes: yes": no counts and no names. The checkbox "Add snippets of my own text" adds the last line you sent to each dropped bot. It is off by default. You see the folder and the full request before sending.

**Hosts:** The Joker, Kind friend, Fluff lover, Smut lover, Gore lover, Wewwa herself, Mafia boss, and **Your own host**: describe who they are and how they write in your own words, in any language, up to 3,000 characters. The model takes the voice and manner from your description; the slide format and the checks stay the same. The description is remembered.

**What it writes:** six slides in fixed forms (a list, a word, a score, a duel, a quote, stickers), an archetype for the final card and new captions for the base slides. Every answer is checked: names and words must come from the folder, numbers must match, lines must fit. If something fails, the host asks once more for the missing part only. Whatever is still missing, the extension builds from your numbers itself, without jokes. The Done screen says what did not pass.

The answer is saved with the count. It is written in one language: switch the language and the jokes hide until you switch back.

### Which model to use

- The request is about 2,000 to 2,500 tokens. The answer is a JSON of a few thousand tokens. A context of 16k is plenty.
- The model has to keep a strict JSON format and short lines. Large cloud models over Chat Completion handle it best. Small local models often break the format, and then you get the auto-built slides without jokes.
- Thinking models spend part of the reply limit on thinking. The host raises the reply limit to at least 8,000 tokens on Chat Completion and 3,000 on Text Completion, and never lowers yours. If the Done screen says the reply was cut off, raise the reply length in your preset or lower the reasoning effort.
- For Russian captions, pick a model that writes natural Russian.
- The request can take a minute or two. A timer shows how long it has been, and **Cancel** stops it.

## Privacy

- The counting happens in your browser. Nothing from your chats leaves it unless you call the host, and then only the short folder described above.
- When the review opens, the browser loads two fonts from Google Fonts (Bricolage Grotesque and Instrument Serif). Like any website request, Google sees your IP address. Nothing from your chats goes there.
- The count is saved in your browser storage, not in SillyTavern's files.
- The saved card has the portraits and names of your top 3, six numbers and the word of the year. Check it before posting.
- Album pictures start blurred.

## Known limits

- The fonts (Bricolage Grotesque, Instrument Serif) have no Cyrillic, so Russian text uses your system fonts.
- Clichés and smut are found by word lists, so the numbers are approximate.
- Deleted messages are not counted. Chats of deleted cards are not visible to SillyTavern and are not counted either.

## More from wewwa (original author)

- [SLAYwrapped](https://github.com/wewwaistyping/SLAYwrapped): the original, for SillyTavern. Has Russian and English.
- [SLAYhomepage](https://github.com/wewwaistyping/SLAYhomepage): a start screen for SillyTavern with your recent bots and 30 themes.
- [SLAYintro](https://github.com/wewwaistyping/SLAYintro): your own loading screen, with your icon, background or video, and tips while Tavern loads.
- [SLAYlorebooks](https://github.com/wewwaistyping/SLAYlorebooks): a two-pane World Info editor. Large lorebooks stop lagging, keys can be tested in place. BETA.
- [SLAYimages](https://github.com/wewwaistyping/SLAYimages): inline image generation with a wardrobe and NPC references.

## Support

- **Problems with this Lumiverse port:** open an issue at https://github.com/decayintime/SLAYwrapped-Lumi/issues. I'm not a coder and this was made with AI help, so I can't promise fixes.
- **Please don't ask wewwa for help with the port.** For the original SillyTavern version, her support is on Telegram: https://t.me/wewwajai

## Credits

- **Original SLAYwrapped:** wewwa ([@wewwajai](https://t.me/wewwajai)), made with Claude. Concept, slides, counting rules, host prompts, design and screenshots are hers.
- **Lumiverse port:** Decayintime, made with AI help (Gemini Neon and Claude Sonnet 5.5).
- Screenshots above are hosted in the original repository.
- Please check the original repository for its license and terms.
