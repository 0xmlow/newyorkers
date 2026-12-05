#!/bin/bash
# the FLORA outputs (GPT Image 2.5, project THE LOST AND FOUND 2026-12-04) into work/raw
cd "$(dirname "$0")/../work/raw"
B=https://media.flora.ai/node-inputs/2026/12/4/anonymous
g(){ [ -s "$1.png" ] || curl -sL -o "$1.png" "$B/$2.png" & }
g w_token a9eacc6a-831b-45f4-ad86-7e622ee7bcab; g w_automat 6736bc22-da16-491d-a6c9-9bae4e282db6; g w_penn 2b90c118-be56-4155-84bf-b32f99071cc0; g w_club b087ed4a-8a45-4ba0-be90-d287a9d4c5c7
g w_road a2dc58cc-3fee-4048-a1a8-fa6dad131f8f; g w_payphone 24091113-24dd-421c-b0fa-b55118a44142; g w_elephant dfaaa4ef-3240-49ec-ac9f-63f93680d96c; g w_mail 0c97e9ba-e894-4c2d-9e29-4682f0bce475
g w_sandwich 354f6461-bd8a-4363-8b1f-6654339434dc; g w_departures 94495510-116f-43b5-89c7-eb23b17b2541
g p_token 6c79d886-de97-4f44-b004-d32e2d5eac95; g p_automat b28fd4ef-1dae-4563-b1e4-cd6625a0de16; g p_penn 0a976fcd-7af4-42f7-bf33-5083f0ed82f6; g p_club 553e4626-8740-45de-94cb-6d33436270a9
g p_checker 1853a6f0-a9bb-4377-bfd3-31595fc3eeea; g p_payphone df96b800-ab05-408d-ae37-a0d1287b443f; g p_elephant b78997ec-e3ea-41d9-b80b-41d2c6ff1aee; g p_mail d703f4b0-499c-4063-b973-6962ca24dd55
g p_sandwich 9913117d-107d-4024-b928-ab4de2114764; g p_departures 6bebf2e1-b5ff-4da0-a434-6fb294e879a4
wait; ls -la | head -40
