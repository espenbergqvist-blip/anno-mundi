/** Looks of the units of Africa south of the Sahara, the Nile and the Horn.
 * h head, s shield (kind.colour.colour.sign), w weapon, m mount (kind.colour.gear), k elephant. */
export const AFRICA: Record<string, string> = {
  nh_levy_spearmen: 'h=hair s=round.hide.white.rings w=spear',
  nh_archers: 'h=band.white w=selfbow',
  nh_shield_spearmen: 'h=band.red s=tallspot.white.brown w=leafspear',
  nh_camel_riders: 'h=greathair w=lance m=camel.-.-.white.red',
  nh_mounted_lancers:
    'h=crescentcap.blue.gold s=studded.hide.gold w=lance m=horse.bay.tassel.blue.gold',
  nh_camel_archers: 'h=greathair w=selfbow m=camel.-.-.red.gold',
  nh_highland_spearmen: 'h=liondiadem.brown.gold s=studded.hide.gold w=broadspear',
  nh_javelin_men: 'h=hair w=javelins',
  nh_shield_infantry: 'h=nasal s=tall.hide.gold.cross w=sword',
  nh_armoured_cavalry:
    'h=nasal.steel.gold+av s=round.blue.gold.patty w=lance m=horse.black.quilt.blue.gold',
  nh_royal_guard:
    'h=crescentcap.crimson.gold s=studded.crimson.gold.cross w=gonfanon.crimson m=horse.white.tassel.crimson.gold',
  nh_peasants: 'h=band.linen w=quarterstaff',
  nubian_royal_bowmen: 'h=crescentcap.white.gold w=longbow',
  nubian_sword_and_shield_men: 'h=kufi.white.red s=tallspot.white.black w=broadblade',
  nubian_camel_lancers: 'h=turban.white w=pennon.blue m=camel.-.-.blue.gold',
  nubian_horse_archers: 'h=band.red w=selfbow m=horse.dun.tassel.red.white',
  nubian_eparchy_garrison: 'h=ironcap s=oval.red.white.patty w=spear',
  ethiopian_chewa_regiment: 'h=band.white s=studded.hide.steel.cross w=javelins',
  ethiopian_highland_horsemen:
    'h=liondiadem.ochre.red s=studded.red.gold w=shortspear m=pony.grey.tassel.red.gold',
  // the Sahel
  sh_village_spearmen: 'h=kufi.linen s=hide.hide.white w=spear',
  sh_bowmen: 'h=hair w=shortbow',
  sh_javelin_men: 'h=band.white w=javelins',
  sh_mounted_spearmen: 'h=wrapknot.white w=javelins m=pony.bay.tack.brown.white',
  sh_camel_riders: 'h=litham.indigo w=spear m=camel.-.-.hide.white',
  sh_quilted_horsemen: 'h=quilthelm.red.white+plume.white w=lance m=horse.grey.quilt.red.white',
  sh_royal_archers: 'h=plumehelm.gold.red w=reflexbow',
  sh_noble_lancers:
    'h=tailturban.white.indigo s=lamt.white.gold w=lance m=horse.chestnut.tassel.indigo.gold',
  sh_desert_camel_lancers: 'h=litham.white s=lamt.white.red w=takoba m=camel.-.-.red.white',
  sh_household_infantry: 'h=quilthelm.white.gold s=tall.crimson.gold.bars w=takoba',
  sh_royal_horse_guard:
    'h=plumehelm.gold.white+av s=round.gold.crimson.star8 w=gonfanon.crimson m=horse.black.quilt.crimson.gold',
  sh_peasants: 'h=leatherhat w=hoe',
  mande_kele_bowmen: 'h=huntercap w=shortbow',
  mande_soninke_horsemen:
    'h=bigturban.white w=lance m=horse.black.tassel.saffron.red s=round.hide.gold.rings',
  mande_mansa_spearmen: 'h=kufi.white.gold s=tall.white.brown.zig w=broadspear',
  mande_donso_hunters: 'h=huntercap.brown w=hunterbow',
  mande_farin_horsemen: 'h=quilthelm.saffron.red w=takoba m=horse.bay.quilt.saffron.red',
  mande_court_sword_bearers: 'h=dogear.white.gold s=round.hide.gold.sun w=takoba',
  central_sudanic_kanem_mailed_horse:
    'h=ironcap+av+feather.white w=lance m=horse.bay.quilt.white.indigo s=hide.white.red.star',
  central_sudanic_hausa_bowmen: 'h=leatherhat.linen w=reflexbow',
  central_sudanic_sorko_river_warriors: 'h=straw w=harpoon',
  central_sudanic_kanembu_spearmen: 'h=tuft s=ambatch w=barbspear',
  central_sudanic_javelin_horsemen: 'h=litham.white w=javelins m=pony.dun.tassel.indigo.white',
  central_sudanic_birni_gate_archers: 'h=quilthelm.indigo.white w=reflexbow',
  songhai_mailed_horsemen:
    'h=plumehelm w=pennon.saffron m=horse.chestnut.quilt.indigo.saffron s=round.white.indigo.star8',
  songhai_askia_foot: 'h=turban.white s=lamt.saffron.crimson.star8 w=spear',
  yoruba_town_archers: 'h=dogear.indigo w=shortbow o=bolt',
  yoruba_eso_guard: 'h=tuft.black.red w=broadblade s=rattan.brown.red',
  yoruba_oyo_horsemen: 'h=coralcap w=lance m=pony.bay.tassel.red.white',
  // the Swahili coast and the south
  sw_town_militia: 'h=kufi.white.red s=round.hide.red.rings w=spear',
  sw_shield_spearmen: 'h=furband.ochre s=tallspot.white.dark w=broadspear',
  sw_bowmen: 'h=hair w=selfbow',
  sw_javelin_throwers: 'h=feathers2.white w=javelins',
  sw_armoured_retainers: 'h=nasal+wrap.white s=dhal.dark.gold w=scimitar',
  sw_dhow_crews: 'h=wrapknot.red w=shortspear',
  sw_elite_archers: 'h=tailturban.saffron.red w=longbow',
  sw_slingers: 'h=band.linen w=sling.linen',
  sw_axe_warriors: 'h=tuft s=tall.brown.white.bars w=tangaxe',
  sw_stone_city_guard: 'h=furband.saffron.dark+crestfan.white s=tall.dark.gold.zig w=broadspear',
  sw_ruler_guard: 'h=turbanhelm.steel.crimson+av s=dhal.crimson.gold.crescent w=khanda',
  sw_peasants: 'h=straw w=fishspear',
  swahili_coastal_marines: 'h=turban.red w=selfbow',
  swahili_waungwana_swordsmen: 'h=kufi.white.gold s=smallround.crimson.gold.star8 w=sabre',
  southern_bantu_enclosure_spearmen:
    'h=feathers2.black.white s=tall.brown.white.lozenge w=leafspear',
  southern_bantu_hunter_bowmen: 'h=furband.tan w=hunterbow',
  southern_bantu_household_spears: 'h=mohawkfeather.white.red s=tallspot.black.white w=bullmace',
};
