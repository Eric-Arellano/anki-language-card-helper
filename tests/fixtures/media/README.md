The pictures and recordings that the notes in `tests/fixtures/anki/` name, so the sandbox can show a
seeded note whole. Every file here is ours to publish, and the starter deck ships some of the
pictures.

Each picture is under the name a note in `tests/fixtures/anki/` gives it. Every recording is
`tone.mp3`, a two-second tone, which the sandbox copies under each name a seeded note or a
scenario's Forvo folder gives one. It was made with:

```sh
ffmpeg -f lavfi -i "sine=frequency=440:duration=2" -ac 1 -ar 22050 -b:a 32k \
  -map_metadata -1 -fflags +bitexact -flags:a +bitexact -id3v2_version 0 tone.mp3
```

`tone-forvo-mono.mp3` and `tone-forvo-stereo.mp3` are shorter tones in the two formats Forvo's
downloads come in, for the tests that turn a recording up or down. They were made the same way, with
`duration=0.2` and `-ar 44100`, and `-ac 1 -b:a 64k` or `-ac 2 -b:a 128k`.

Each picture is from Wikimedia Commons, in the public domain or under CC0, so the screenshots that
show it need no credit. Each is a thumbnail Commons serves, at most 500 pixels wide, with the JPEGs
re-encoded by `ffmpeg -map_metadata -1 -q:v 5`. A new one needs the same license, and a row here.

| File | Word | Shows | Source | License |
| ---- | ---- | ----- | ------ | ------- |
| `paste-997ad7d7a4d8a304cb811c9453e72c85a2fe5437.jpg` | בית | a two-storey house | [Bigger single-family home.jpg](https://commons.wikimedia.org/wiki/File:Bigger_single-family_home.jpg), SanibLemar | Public domain |
| `paste-bc38c0336cc7bbc1cb96638340e10ed882aed1ea.jpg` | בית משפט | Malaysia's Palace of Justice | [Direct view of the front of Palace of Justice, Putrajaya.jpg](https://commons.wikimedia.org/wiki/File:Direct_view_of_the_front_of_Palace_of_Justice,_Putrajaya.jpg), Wolfiewhite | CC0 |
| `school.jpg` | בית ספר | a school among trees | [Primary school Zarko Zrenjanin Kikinda.jpg](https://commons.wikimedia.org/wiki/File:Primary_school_Zarko_Zrenjanin_Kikinda.jpg), Dobrislava | CC0 |
| `paste-7cf8ec51b9b2f51dbef69c40afcb148bc42d6e46.png` | בית חולים | a hospital and its car park | [Westlake Hospital exterior 2020.jpg](https://commons.wikimedia.org/wiki/File:Westlake_Hospital_exterior_2020.jpg), Patrick Bray/US Army Crops of Engineers | Public domain |
| `synagogue.JPG` | בית כנסת | a synagogue's front | [Exterior of the Synagogue in Mátészalka.jpg](https://commons.wikimedia.org/wiki/File:Exterior_of_the_Synagogue_in_M%C3%A1t%C3%A9szalka.jpg), Szilas | Public domain |
| `paste-73a276540e531d93cb30fa37ffb987806073d30a.jpg` | אמא | a painting of a mother asleep by a cradle | [Christian Krohg - Mother and Child - Google Art Project.jpg](https://commons.wikimedia.org/wiki/File:Christian_Krohg_-_Mother_and_Child_-_Google_Art_Project.jpg), Christian Krohg | Public domain |
| `paste-83d63fa7efc9b869ac32f9c786c4e0a1e882e782.jpg` | אמא, Variant 1 prompt | mothers with their babies at a baby show | [A group of proud mothers, with their babies which they entered in the Hoover Play Grounds Baby Show LCCN97519621.jpg](https://commons.wikimedia.org/wiki/File:A_group_of_proud_mothers,_with_their_babies_which_they_entered_in_the_Hoover_Play_Grounds_Baby_Show_LCCN97519621.jpg), National Photo Company Collection | Public domain |
| `dog-on-a-beach.jpg` | כלב | a dog on a beach | [Josie swims in Valois Bay.jpg](https://commons.wikimedia.org/wiki/File:Josie_swims_in_Valois_Bay.jpg), Carocaropilates | CC0 |
| `white-puppy.jpg` | כלב, Variant 1 prompt | a white puppy | [Puppy filtered.jpg](https://commons.wikimedia.org/wiki/File:Puppy_filtered.jpg), no name provided | CC0 |
| `tabby-cat.jpg` | חתול | a cat's face | [Tabby cat with blue eyes-3336579.jpg](https://commons.wikimedia.org/wiki/File:Tabby_cat_with_blue_eyes-3336579.jpg), AdinaVoicu | CC0 |
| `clownfish.jpg` | דג | a clownfish | [Orange Storm Clownfish left.jpg](https://commons.wikimedia.org/wiki/File:Orange_Storm_Clownfish_left.jpg), Bruxton | CC0 |
| `two-people-walking.jpg` | ללכת | two people walking away | [Young people walking in the street, Hungary 2011.jpg](https://commons.wikimedia.org/wiki/File:Young_people_walking_in_the_street,_Hungary_2011.jpg), Keymeulen | CC0 |
| `paste-3abbe0381a01490b6b4d495936afc25b3091fa52.jpg` | מכונית | a red sedan | [1991 Holden Commodore (VN) Executive sedan (2015-06-18) 01.jpg](https://commons.wikimedia.org/wiki/File:1991_Holden_Commodore_(VN)_Executive_sedan_(2015-06-18)_01.jpg), OSX | Public domain |
| `paste-06190fddc1f747970f9b3aae48658495fcef4de0.jpg` | אוטו | a white sedan | [1995-1996 Holden VS Statesman sedan 01.jpg](https://commons.wikimedia.org/wiki/File:1995-1996_Holden_VS_Statesman_sedan_01.jpg), OSX | Public domain |
| `paste-2bdfe949b5c694fba9870569e3b56e8095bea0fa.jpg` | כרטיס | a boarding pass | [Western Airlines boarding pass 1972-08-22.jpg](https://commons.wikimedia.org/wiki/File:Western_Airlines_boarding_pass_1972-08-22.jpg), Western Airlines | Public domain |
| `theatre-ticket.jpg` | כרטיס | a theatre ticket | [Ritz Theatre Natchez, Miss 10 cent ticket.png](https://commons.wikimedia.org/wiki/File:Ritz_Theatre_Natchez,_Miss_10_cent_ticket.png), Ritz Theatre, Natchez, Miss / Globe Ticket Company | Public domain |
| `wooden-table.jpg` | שולחן | a long wooden table | [Dining Table MET ADA3253.jpg](https://commons.wikimedia.org/wiki/File:Dining_Table_MET_ADA3253.jpg), Metropolitan Museum of Art | CC0 |
| `dirt-road.jpg` | דרך | a path across a meadow | [Dirt road between Susice and Kudlovice.jpg](https://commons.wikimedia.org/wiki/File:Dirt_road_between_Susice_and_Kudlovice.jpg), Drummyfish | CC0 |
| `fork-in-the-road.jpg` | דרך | a fork in a road, from above | [Fork in the road.jpg](https://commons.wikimedia.org/wiki/File:Fork_in_the_road.jpg), Wikideas1 | CC0 |
| `paste-a3fdf5984f0fdf990de3ad910b5c7f379e227fe0.jpg` | שכונה | houses along a street | [Pinehurts neighborhood, Richmond.jpg](https://commons.wikimedia.org/wiki/File:Pinehurts_neighborhood,_Richmond.jpg), Packer1028 | CC0 |
| `paste-2e8eb9af03728028e2141d8e0d7a01d1ebc84a74.jpg` | שכונה | a suburb from the air | [StateLibQld 1 171443 Aerial photograph of the suburb of Hamilton, 1931.jpg](https://commons.wikimedia.org/wiki/File:StateLibQld_1_171443_Aerial_photograph_of_the_suburb_of_Hamilton,_1931.jpg), Contributor(s): The Queenslander | Public domain |
| `boy-by-a-stream.jpg` | ילד | a child on the rocks of a stream | [Boy playing in San Juan Bautista River.jpg](https://commons.wikimedia.org/wiki/File:Boy_playing_in_San_Juan_Bautista_River.jpg), Wilfredo Rodríguez (Wilfredor) | CC0 |
| `paste-7d99cd0a8447a41edf80eab9f3c4951a7034b6c8.jpg` | ילד | a child reaching for tomatoes | [A boy playing with cherry tomatoes.jpg](https://commons.wikimedia.org/wiki/File:A_boy_playing_with_cherry_tomatoes.jpg), Nayan j Nath | CC0 |
