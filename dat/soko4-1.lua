-- NetHack may be freely redistributed. See license for details.
-- HetNack's alternate entrance to Sokoban.
des.level_init({ style = "solidfill", fg = " " })
des.level_flags("mazelevel", "premapped", "hardfloor", "solidify", "noteleport")
des.map([[
-------------------------
|.......................|
|.---------------------.|
|.....|           |.....|
|.....-------------.....|
|.......................|
|.....-------------.....|
|.....|           |.....|
-------           -------
]])
des.region(selection.area(0, 0, 24, 8), "lit")
des.non_diggable(selection.area(0, 0, 24, 8))
des.non_passwall(selection.area(0, 0, 24, 8))
des.levregion({ region = { 2, 5, 2, 5 }, type = "branch" })
des.stair("up", 22, 5)

-- The short hall has sleeping guards. The longer gallery advertises its
-- dart traps and leaves room at each end to approach or retreat.
des.monster({ id = "orc-captain", coord = { 12, 5 }, peaceful = 0, asleep = 1 })
des.monster({ id = "hill orc", coord = { 14, 5 }, peaceful = 0, asleep = 1 })
des.trap({ type = "dart", coord = { 8, 1 }, seen = true })
des.trap({ type = "dart", coord = { 16, 1 }, seen = true })
des.engraving({ coord = { 2, 5 }, type = "engrave",
                text = "Vault watch on the short hall. Mind the darts in the gallery." })
des.object({ class = "%", coord = { 22, 6 } })
