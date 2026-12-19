# Writing for DataBuilds.dev

DataBuilds is Adam Klaus's personal website. Someone might arrive with two files of research citations, a question about a basketball player or a few minutes to play with a simulation. Another reader might want to know exactly how a dbt model counts visits. Give the first person a quick way to try something and the second a way to follow the details.

## Sound like Adam

Write in the first person when Adam is introducing himself, explaining a choice or sharing an opinion. Use contractions and complete sentences. He is a data engineer in Chicago who likes figuring out how things work. His interest in data engineering and AI comes through in the questions he asks and the examples he picks.

Keep the welcome simple. The [homepage](../../web/src/Pages.tsx) opens with “Hi, I'm Adam.” followed by “I'm a data engineer based in Chicago with a particular interest in data infrastructure, machine learning and AI.” The invitation is “Feel free to take a look around!”

A little humor is welcome when it fits. On About, the site is “a pretty convenient excuse to experiment with new technologies and occasionally overengineer something that probably didn't need it.” Let that line stand on its own. A joke in an upload error would get in the way.

Use the background Adam has supplied. Keep employer descriptions high level. Never invent a personal story, a motive, a result, a client, an internal initiative or a tool he has used. For an example design, “I'd consider” is often the right tense.

## Choose words that help the visitor

| Instead of | Use |
| --- | --- |
| Work | Projects |
| Systems you can explore. | My projects |
| Built to be explored. | Some things I've built |
| Explore the technical foundations of this implementation. | How it works |
| Initiate the inference workflow. | Run prediction |
| No records are currently available for processing. | Upload a file to get started. |
| An unexpected error occurred during image classification. | I couldn't process that image. Try another photo or check the file requirements. |
| Auto-merge confidence | Auto-merge score |
| Reference architecture, not a tested deployment recipe. | These are examples of how I'd approach each setup. |

- Use **Projects** in navigation. Keep `/work` and the analytics name `work`. Use **Landscape Image Classifier** with `/work/landscape-intelligence` and `landscape_img`. The [project registry](../../web/src/content/projects.ts) supplies the same descriptions and actions to Home and Projects.
- Use **The DataBuilds platform** for the project and **How this site works** for the tour. **Stack** opens **The open-source data stack.** Make clear which tools are in use here and which belong to a hypothetical setup.
- Use **Notes** for personal writing and **Lab** for the smaller experiments. “Better data. Better intelligence.” is an essay title and a thread that runs through the work. Keep it out of recurring page headers and footers.
- Button labels should say what will happen. “Upload a photo”, “Analyze references” and “Download results” are good examples. Keep the same words in instructions, accessible names and error recovery.
- Use sentence case. Let the stylesheet handle uppercase labels. Avoid em dashes, promotional language, forced contrasts, adjective piles and repeated lists of three. Give a heading one job. If the heading answers the question, delete the line that repeats it.

## Introduce a project

Start with the question or the practical problem. In the next sentence, say what Adam built. Give readers an input they can try right away. A small experiment might only need the question and a control.

> How much can you tell about a player's future in the WNBA from their college basketball career?
>
> I built this model using historical NCAA and WNBA statistics to see whether there were patterns in college performance that could help predict long-term professional impact.

A researcher knows the pain of two slightly different citations. Lead with that frustration. Explain what the cleaner does with a missing DOI once the reader reaches matching settings. Someone trying Happy Prime can see 19 → 82 → 68 → 100 → 1 before they need a formal definition of cycle detection.

Keep the first action close to the introduction. Put optional mechanics in a disclosure with a question or a short heading. Keep privacy, upload limits and interpretation caveats visible where someone needs them. Describe actual processing, including when files go to the server. Give a specific way to recover from an error without exposing private input.

## Explain the choices and the limits

Use the precise technical term when it helps someone investigate further. Explain it through something the reader can observe. Data lineage starts with “If you've ever wondered where a particular number in a report came from, that's essentially what data lineage helps answer.” Let readers follow the daily visit count to its inputs.

Pair a recommendation with the circumstance that would change it. For example, “DuckDB is one of my favorite tools for personal data projects. I can query large datasets, read directly from object storage and run analytical transformations without having to maintain a database server.” Then explain when concurrent writers might warrant a different database. Keep licensing, service fees and model terms distinct.

| What the reader sees | What to explain |
| --- | --- |
| A WNBA percentage | Define the career Win Shares cutoff and population. Explain which stats were missing. A sample prediction can match the saved model exactly even when there's no reproducible holdout or calibration evidence. |
| An image label | The highest average score wins. A tile vote counts a tile's top choice. Neither measures how much of the photo contains that scene. An unrelated photo still gets one of six labels. |
| A proposed citation match | Describe the similarity score, thresholds, decisions and effect on the export. A score of 90 doesn't imply a 90% probability. |
| A data diagram | Label a simplified example once. For a parsed snapshot, keep the source date and fingerprint. A test definition doesn't establish that a recent run passed. |

Report only verified outcomes. Distinguish a hypothetical example from an observation, and a configured capability from an active service. Use the [implementation record](IMPLEMENTATION.md) to check what is known.

## Write a Note

Open with a thought Adam has actually expressed or a question a project raised. Follow one example long enough to make the idea concrete. In “Better data. Better intelligence.” the reader first has to find a handful of documents among thousands. Later, counting projects in Chicago gives SQL a clear job. The harder question is what those projects had in common.

Use short paragraphs and descriptive subheads such as “Finding the right information” and “Sometimes SQL is enough”. Link relevant code or a working example where readers can follow it. End where the thought ends. Skip a second introduction, a generic industry prediction or a recap of every point.

## Before publishing a change

Read the page aloud. If a paragraph could describe almost any project, replace it with one real detail or remove it. Read the page again as someone who only wants to use the tool. Check sample, pending, success, empty and error states. Keep the [route metadata](../../web/src/content/routes.json), diagram descriptions, captions, form labels and link targets in sync. Retain source links, attribution and meaningful limitations. Follow the [review process](ROADMAP.md#working-process-for-each-implementation-phase) for both themes and record anything that could not be verified.
