-- Experimental zoo heist. Actual monsters and movement, one marked prize.
des.level_init({style="solidfill", fg=" "})
des.level_flags("mazelevel","hardfloor","solidify","noflip","premapped")
des.map([[
-----------------------------
|...........................|
--+-----------------------+--
|...........................|
|...........................|
|...........................|
|...........................|
|FFFF+FFFFFFFF+FFFFFFFF+FFFF|
|........|........|.........|
|........|........|.........|
-----------------------------
]])
des.region(selection.area(0,0,28,10), "lit")
des.door("locked",2,2)
des.door("locked",26,2)
for _,x in ipairs({5,14,23}) do des.door("locked",x,7) end
des.levregion({region={2,5,2,5},type="branch"})
des.engraving({coord={2,5},type="burn",text="Zoo vault: lifting the prize sounds the alarm."})
local prize = percent(75) and "bag of holding" or "amulet of reflection"
des.object({id=prize,coord={26,5},buc="not-cursed",achievement=1})
local cages = {
  {4,8,"goblin","jackal"}, {6,9,"large kobold","hobgoblin"},
  {12,8,"giant ant","hill orc"}, {16,9,"acid blob","rothe"},
  {22,8,"wolf","ape"}, {25,9,"large dog","wolf"}
}
for _,c in ipairs(cages) do
  des.monster({id=percent(50) and c[3] or c[4],coord={c[1],c[2]},peaceful=0,asleep=1})
end
