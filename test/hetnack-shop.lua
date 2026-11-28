-- Wizard playtest room. Enter from the west and inspect the marked stock.
des.level_init({ style = "solidfill", fg = " " })
des.level_flags("mazelevel", "noflip")
des.map([[
---------------------
|........|..........|
|........|..........|
|........+..........|
|........|..........|
|........|..........|
---------------------
]])
des.door("open", 9, 3)
des.region(selection.area(1, 1, 8, 5), "lit")
des.region({ region = { 10, 1, 19, 5 }, type = "shop", lit = 1, filled = 1 })
des.stair("up", 2, 3)
des.object({ id = "potion of full healing", coord = { 13, 3 } })
des.object({ id = "potion of full healing", coord = { 3, 3 } })
des.object({ id = "plate mail", spe = 3, coord = { 3, 4 } })
des.object({ id = "two-handed sword", spe = 0, coord = { 3, 2 } })
des.object({ id = "corpse", montype = "floating eye", coord = { 2, 4 } })
