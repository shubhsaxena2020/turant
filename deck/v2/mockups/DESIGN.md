# Turant mobile design system

After language selection, the first screen asks the person to speak. Once Turant hears a loss, the primary action becomes a call to the bank. The same teal follows the next action through the recovery plan.

[Open the component sheet](00-design-system.html) · [View the seven-screen board](board.png)

## Colour

| Token | Hex | Use |
| --- | --- | --- |
| Paper / surface | `#FBFAF6` / `#FFFFFF` | Warm canvas and white working cards |
| Reading ink / body / muted | `#173337` / `#334E50` / `#526966` | Titles, instructions and supporting labels |
| Action teal / deep teal | `#075E5B` / `#104E50` | Primary buttons, voice panel and recovery headings |
| Mist | `#E8F2EB` | Selected languages, heard facts and the active navigation tab |
| Rule / input edge | `#C7D5CE` / `#758E86` | Group separators and stronger control outlines |
| Helpline amber / brown | `#FFF0CB` / `#633808` | Persistent national 1930 shortcut |
| Mark gold | `#FFCF76` | Waveform inside Lane UI’s Turant mark |

The cream paper, waveform, italic voice prompt and original listening companion carry Turant’s identity across the redesign. The earlier ember `#FF5A36`, lilac `#F0D7FF`, violet `#B48CFF` and near-black ink `#0E0C12` are the reference palette. Their warm and purple tones survive in the companion and object artwork. The old dark masthead and full-width portrait consumed the first view. The new portrait fits inside the introductory card, beside the words it supports.

## Type and numbers

| Role | Size | Treatment |
| --- | --- | --- |
| Screen title | 32–38 px | Bold Archivo, short and left aligned |
| Section title / transcript | 20–23 px | Sentence case and enough line height to read aloud |
| Body / primary action | 16–18 px / 18–21 px | Plain English, a concrete verb on each button |
| Navigation / supporting label | 14–16 px | Progress, provenance and secondary information |
| Numbers | 22 px field / 29 px telephone | JetBrains Mono for easily checked digit groups |

EB Garamond italic marks the conversational phrase on Home. The HTML embeds the project’s fonts and uses system fallbacks for Indic scripts. Language choices pair English and native names. Display the amount as **₹25,000**, the bank line as **1800 11 1109**, and the UTR as **0000 0000 0123**. Copy the UTR as **000000000123** so the leading zeros survive.

## Layout and components

- Reserve separate rows for system status, app header, scrolling content, quick actions and the home indicator. Apply safe-area insets at the edges. Keep the heading and the next action in the content row.
- Use 18 px side margins at the review size, 6–10 px between related controls, 12–16 px inside working cards and about 20 px between sections. Use 10–12 px control corners, 14–16 px card corners and 20 px on the voice panel.
- Primary buttons are full-width teal with white text and at least 52 px of height. The Speak target is 61 px high. Secondary actions use text and an icon or a white outline. Interactive targets are at least 48 × 48 px.
- Keep one decision in each card. A check and a count confirm language selection. Numbered steps, a check, “Done” and “Next step” communicate progress even when colour cues are unavailable. Read-aloud controls sit beside the words the person will hear.
- Keep Report, My cases and the amber 1930 shortcut in stable positions. On the bank screen the primary number belongs to SBI. The national helpline stays in its usual place.

## Motion and contrast

Use a 120 ms transform for press feedback. For live state changes, pair a short opacity or transform transition with a persistent label such as “Listening” or “Done”. Remove decorative movement when reduced motion is requested. The mockup waveform is a still frame.

White on action teal measures 7.61∶1, ink on paper 12.85∶1 and brown on helpline amber 8.85∶1. The lowest measured text pair in the eight default views is muted text on mist at 5.13∶1. The stronger input edge measures 3.52∶1 against white.
