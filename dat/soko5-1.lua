-- A one-floor zoo heist. Only pens with a visible gate can open.
des.level_init({ style = "solidfill", fg = " " })
des.level_flags("mazelevel", "hardfloor", "solidify", "noflip", "premapped")
des.map([[
-----------------------------------
|..........|...........|..........|
|..........|...........|..........|
|..........|...........|..........|
|FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF|
|.................................|
|.................................|
|...---------------------------...|
|...|                         |...|
|...|                         |...|
|...|                         |...|
|...---------------------------...|
|..........|...........|..........|
|..........+...........+..........|
|FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF|
|..........|...........|..........|
|..........|...........|..........|
-----------------------------------
]])
des.region(selection.area(0, 0, 34, 17), "lit")
des.levregion({ region = { 2, 8, 2, 8 }, type = "branch" })
-- Level teleports use arrival regions instead of the branch stairs.
des.teleport_region({ region = { 1, 7, 3, 9 }, dir = "both" })
des.message("Zoo entrance. Keeper Walk leads north, Public Gallery south. Both reach the prize to the east.")

-- Ordinary fire doors can be closed behind the player on the public route.
des.door("closed", 11, 13)
des.door("closed", 23, 13)

local gates = { 6, 17, 28 }
local pens = {
    { "jackal", percent(50) and "coyote" or "jackal" },
    { "wolf", percent(50) and "large dog" or "wolf" },
    { "kitten", percent(50) and "little dog" or "kitten" },
    { "rothe", percent(50) and "rothe" or "lichen" },
    { "acid blob", percent(50) and "large kobold" or "acid blob" },
    { "hobgoblin", percent(50) and "hill orc" or "goblin" }
}
-- North houses one predator pair behind a gate. In the public wing, one
-- or two pairs have gates. All remaining exhibits have fixed iron bars.
local keeper = math.random(1, 3)
local public = math.random(1, 3)
local extra = percent(50) and (public % 3 + 1) or 0
for i, pair in ipairs(pens) do
    local column = (i - 1) % 3 + 1
    local x = gates[column]
    local north = i <= 3
    if (north and column == keeper)
       or (not north and (column == public or column == extra)) then
        des.terrain(x, north and 4 or 14, "+")
        des.door("locked", x, north and 4 or 14)
    end
    for j, species in ipairs(pair) do
        des.monster({ id = species, coord = { x + (j == 1 and -1 or 1),
                      north and 3 or 15 }, peaceful = 0, asleep = 1 })
    end
end

des.engraving({ coord = { 2, 8 }, type = "burn",
    text = "KEEPER WALK north. PUBLIC GALLERY south. Prize alarm opens gated pens." })
local roster = string.format("Drill roster: %s on keeper walk; %s%s in gallery.",
    pens[keeper][1], pens[3 + public][1], extra > 0 and (" and " .. pens[3 + extra][1]) or "")
des.engraving({ coord = { 32, 8 }, type = "burn", text = roster })
des.object({ id = percent(75) and "bag of holding" or "amulet of reflection",
             coord = { 32, 8 }, buc = "not-cursed", achievement = 1 })
