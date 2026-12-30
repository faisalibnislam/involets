# Merchandise photos

`/brand#merchandise` shows only pictures, with no logo laid over them on the page. All twelve are finished as of
2026-12-30: cards and T-shirt from ChatGPT (codex-bridge), the rest from Nano Banana 3 through the Gemini CLI (`agy`),
which the owner allowed for when ChatGPT is out of credits. Each logo was enlarged and compared with the artwork. Use
the prompts below to redo one or add another.

Compare the logo in every result with the artwork before using it: the letter shapes, and the four rings (three open
outwards, the bottom right closed). Redo any that differ. Save as `public/site/brand/item-<name>.webp` (`cwebp -q 84`)
with a phone cut `item-<name>-s.webp` (520px wide, 1000px for wide, big and full), and correct its size in `merchandise()`.

References are renders of `public/app/logo/involets-full.svg` ("logo"), `involets-mark.svg` in black on white
("black symbol") and in white on black ("white symbol"), at 900px or wider.

Every prompt starts with: "Edit task with exact artwork. Image 1 is the brand artwork. Generate one ultra-realistic
photograph." and ends with: "Reproduce the artwork EXACTLY: same letter shapes, same four-ring symbol, top left, top
right and bottom left rings open towards their corners, bottom right ring complete. No other text, no labels, no
person. No CGI look."

| Name | Reference | Shape | Scene |
| --- | --- | --- | --- |
| tote | black symbol | 1:1 | Heavy canvas tote on a wooden peg, bright green wall (#1DCB78), slightly filled, warm side sun, crisp shadow; large screen print |
| mugs | logo, black symbol | 3:2 | Two ceramic mugs on a pale oak desk by a window, one with coffee; left sky blue glaze (#B0E1F5) with the symbol, right white with the logo |
| shorts | white symbol | 1:1 | Black heavyweight jersey shorts, flat lay on yellow (#FDCA41), hard sun; small white embroidery near the left hem |
| cap | white symbol | 1:1 | Black twill cap on a light grey concrete block, facing the camera; raised white embroidery on the front |
| notebook | logo | 1:1 | Sky blue cloth notebook with a black elastic on white linen, black pen, edge of a coffee cup, leaf shadows; matte black foil |
| poster | the finished poster | 1:1 | Bus shelter panel with a slim black frame on a tree-lined street, late sun, slight angle, the poster complete and uncropped |
| clock | black symbol | 1:1 | Round clock, thin black rim, white dial without numerals, ten past ten, green second hand, sky blue wall above an oak shelf with a plant; small symbol on the lower dial |
| bag | logo | 1:1 | Matte yellow (#FDCA41) paper bag with black rope handles on a black stone plinth, near-black background, white tissue, one key light |
| letter | logo | 3:2 | From above on sky blue paper: white cotton letterhead and envelope with the logo large near the top, close up (small lettering comes out too thin), black fountain pen, brass clip, hard sun |
| stickers | sheet of the five stickers | 1:1 | Die-cut vinyl stickers on the plain lid of a dark laptop, yellow desk, soft daylight |
