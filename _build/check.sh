#!/bin/bash
# check.sh [name=query ...]: headless shots of every chamber into work/check and a contact sheet (ONLY IN NEW YORK's shot.py)
cd "$(dirname "$0")/.."; OUT=work/check; mkdir -p $OUT
SHOTS=("$@"); if [ ${#SHOTS[@]} -eq 0 ]; then SHOTS=(
 "token_a=room=token" "token_b=room=token&at=0,9.4&look=0,0.18"
 "automat_a=room=automat&look=-2.2,0.35" "automat_b=room=automat&at=7.2,2.5,9&look=1.6,-0.1"
 "penn_a=room=penn&look=0,0" "penn_b=room=penn&at=1.6,10&look=0.5,0.3"
 "club_a=room=club&look=0,0" "club_b=room=club&at=2.2,-17&look=0,0"
 "checker_a=room=checker&look=0,0.5" "checker_b=room=checker&at=3,3&look=2.2,0.15"
 "payphone_a=room=payphone&look=0,0" "payphone_b=room=payphone&at=0,-9&look=2.9,0"
 "elephant_a=room=elephant&look=0,0.25" "elephant_b=room=elephant&at=0,3.2&look=0,0.32"
 "mail_a=room=mail&look=0,0.1" "mail_b=room=mail&at=-0.8,3.6&look=-0.5,0.3"
 "sandwich_a=room=sandwich&look=0,0.2" "sandwich_b=room=sandwich&at=-8,5&look=-1.9,0.1"
 "departures_a=room=departures&look=1.57,0.12" "departures_b=room=departures&at=20,-6&look=1.2,0.15"
); fi
python3 "../ONLY IN NEW YORK 2026-11-01/_build/shot.py" $OUT "${SHOTS[@]}" --site "$PWD/site" --page 'index.html?shot=1&' --http 4283 --port 9353 --w 1280 --h 720 --wait ${WAIT:-6}
python3 - <<'P'
import glob, os
from PIL import Image
fs = sorted(glob.glob("work/check/*.png")); W, H = 640, 360; cols = 4; rows = (len(fs) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, H * rows))
for i, f in enumerate(fs): sheet.paste(Image.open(f).convert("RGB").resize((W, H)), ((i % cols) * W, (i // cols) * H))
sheet.save("work/check_sheet.jpg", quality=82); print("sheet", sheet.size, len(fs))
P
