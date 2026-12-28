/** Looks of the units of Africa south of the Sahara, the Nile and the Horn. */
export const AFRICA: Record<string, string> = {
  nh_levy_spearmen: 'h=hair b=shamma.white.blue s=round.hide.white.rings w=spear f=curls g=river',
  nh_archers: 'h=band.white b=dhoti.white.red w=selfbow o=arrow x=quiverl.red f=curls g=river',
  nh_shield_spearmen:
    'h=band.red b=tunictrim.white.red s=tallspot.white.brown w=leafspear f=curls g=river',
  nh_camel_riders: 'h=greathair b=bareshawl.white.red w=lance m=camel.-.-.white.red g=desert',
  nh_mounted_lancers:
    'h=crescentcap.blue.gold b=qaba.white.blue s=studded.hide.gold w=lance m=horse.bay.tassel.blue.gold f=beard g=village',
  nh_camel_archers:
    'h=greathair b=dhoti.linen.brown w=selfbow m=camel.-.-.red.gold x=quiver.hide g=desert',
  nh_highland_spearmen:
    'h=liondiadem.brown.gold b=shamma.white.red s=studded.hide.gold w=broadspear f=beard,curls g=mountains',
  nh_javelin_men: 'h=hair b=hidecape.hide.white w=javelins f=curls g=mountains',
  nh_shield_infantry: 'h=nasal b=mail.-.white s=tall.hide.gold.cross w=sword f=beard g=river',
  nh_armoured_cavalry:
    'h=nasal.steel.gold+av b=mail.-.blue s=round.blue.gold.patty w=lance m=horse.black.quilt.blue.gold f=beard g=palace',
  nh_river_boats: 'v=nile sail=smallsquare.white.brown t=oars h=kufi.white f=curls',
  nh_red_sea_dhow: 'v=dhow sail=lateen.linen.red t=banner,cargo h=turban.white f=beard',
  nh_royal_guard:
    'h=crescentcap.crimson.gold b=scale.gold.crimson s=studded.crimson.gold.cross w=gonfanon.crimson m=horse.white.tassel.crimson.gold x=cloak.white f=beard g=palace',
  nh_peasants: 'h=band.linen b=smock.white.brown w=quarterstaff f=curls g=village',
  nubian_royal_bowmen:
    'h=crescentcap.white.gold b=longrobe.crimson.gold w=longbow o=arrows3 x=necklace.gold,quiverl.gold f=curls g=palace',
  nubian_sword_and_shield_men:
    'h=kufi.white.red b=dhoti.red.white s=tallspot.white.black w=broadblade f=curls,beard g=river',
  nubian_camel_lancers:
    'h=turban.white b=mail.-.linen w=pennon.blue m=camel.-.-.blue.gold f=beard g=desert',
  nubian_horse_archers:
    'h=band.red b=qaba.white.red w=selfbow m=horse.dun.tassel.red.white x=quiver.red f=curls g=river',
  nubian_eparchy_garrison:
    'h=ironcap b=gambeson.white.red s=oval.red.white.patty w=spear x=quiverl.red f=beard g=castle',
  ethiopian_chewa_regiment:
    'h=band.white b=shamma.white.green s=studded.hide.steel.cross w=javelins x=cloak.green f=curls,beard g=mountains',
  ethiopian_highland_horsemen:
    'h=liondiadem.ochre.red b=shamma.white.red s=studded.red.gold w=shortspear m=pony.grey.tassel.red.gold f=curls,beard g=mountains',
  // the Sahel
  sh_village_spearmen: 'h=kufi.linen b=tunictrim.indigo.white s=hide.hide.white w=spear g=village',
  sh_bowmen: 'h=hair b=dhoti.indigo.white w=shortbow o=broadarrow x=quiverl.hide f=curls g=savanna',
  sh_javelin_men: 'h=band.white b=hidecape.hide.white w=javelins g=savanna',
  sh_mounted_spearmen:
    'h=wrapknot.white b=boubou.linen.brown w=javelins m=pony.bay.tack.brown.white g=savanna',
  sh_camel_riders: 'h=litham.indigo b=boubou.indigo.white w=spear m=camel.-.-.hide.white g=desert',
  sh_quilted_horsemen:
    'h=quilthelm.red.white+plume.white b=quiltsahel.red.white w=lance m=horse.grey.quilt.red.white g=palace',
  sh_royal_archers:
    'h=plumehelm.gold.red b=boubou.white.crimson w=reflexbow o=arrows3 x=necklace.gold,quiver.gold g=palace',
  sh_noble_lancers:
    'h=tailturban.white.indigo b=boubou.white.indigo s=lamt.white.gold w=lance m=horse.chestnut.tassel.indigo.gold g=savanna',
  sh_desert_camel_lancers:
    'h=litham.white b=longrobe.black.white s=lamt.white.red w=takoba m=camel.-.-.red.white g=desert',
  sh_household_infantry:
    'h=quilthelm.white.gold b=quiltstripe.white.crimson s=tall.crimson.gold.bars w=takoba x=necklace.gold g=palace',
  sh_war_canoes: 'v=canoe sail=none t=paddles,archers h=kufi.white b=bare',
  sh_royal_horse_guard:
    'h=plumehelm.gold.white+av b=mail.-.gold s=round.gold.crimson.star8 w=gonfanon.crimson m=horse.black.quilt.crimson.gold x=cloak.white g=palace',
  sh_peasants: 'h=leatherhat b=smock.white.hide w=hoe g=village',
  mande_kele_bowmen:
    'h=huntercap b=hunter.ochre.bone w=shortbow o=broadarrow x=quiver.hide g=savanna',
  mande_soninke_horsemen:
    'h=bigturban.white b=boubou.saffron.white w=lance m=horse.black.tassel.saffron.red s=round.hide.gold.rings g=palace',
  mande_mansa_spearmen:
    'h=kufi.white.gold b=quiltstripe.white.ochre s=tall.white.brown.zig w=broadspear g=village',
  mande_donso_hunters:
    'h=huntercap.brown b=hunter.brown.white w=hunterbow o=dagger x=amulets.red,quiverl.hide,horsetail.black f=goatee g=forest',
  mande_farin_horsemen:
    'h=quilthelm.saffron.red b=quiltsahel.white.red w=takoba m=horse.bay.quilt.saffron.red g=savanna',
  mande_court_sword_bearers:
    'h=dogear.white.gold b=boubou.white.gold s=round.hide.gold.sun w=takoba x=necklace.gold g=palace',
  central_sudanic_kanem_mailed_horse:
    'h=ironcap+av+feather.white b=mail.-.indigo w=lance m=horse.bay.quilt.white.indigo s=hide.white.red.star g=savanna',
  central_sudanic_hausa_bowmen:
    'h=leatherhat.linen b=boubou.indigo.white w=reflexbow o=arrow x=quiver.red g=walls',
  central_sudanic_sorko_river_warriors:
    'h=straw b=dhoti.indigo.white w=harpoon x=net.linen g=river',
  central_sudanic_kanembu_spearmen:
    'h=tuft b=hidecape.hide.indigo s=ambatch w=barbspear f=paint.white g=savanna',
  central_sudanic_javelin_horsemen:
    'h=litham.white b=boubou.linen.indigo w=javelins m=pony.dun.tassel.indigo.white g=savanna',
  central_sudanic_birni_gate_archers:
    'h=quilthelm.indigo.white b=quiltstripe.white.indigo w=reflexbow o=throwknife x=quiver.red g=walls',
  songhai_mailed_horsemen:
    'h=plumehelm b=maillong w=pennon.saffron m=horse.chestnut.quilt.indigo.saffron s=round.white.indigo.star8 g=river',
  songhai_askia_foot: 'h=turban.white b=mail.-.saffron s=lamt.saffron.crimson.star8 w=spear g=town',
  songhai_war_canoes: 'v=piragua.brown.white sail=none t=paddles,spears h=turban.white b=boubou',
  yoruba_town_archers:
    'h=dogear.indigo b=dhoti.indigo.white w=shortbow o=bolt x=quiverl.hide,necklace.red g=walls',
  yoruba_eso_guard:
    'h=tuft.black.red b=leopard.ochre.crimson w=broadblade s=rattan.brown.red x=beads.red,amulets.hide f=goatee g=palace',
  yoruba_oyo_horsemen:
    'h=coralcap b=quiltstripe.indigo.white w=lance m=pony.bay.tassel.red.white x=beads.red g=savanna',
  // the Swahili coast and the south
  sw_town_militia: 'h=kufi.white.red b=longrobe.white.blue s=round.hide.red.rings w=spear g=coast',
  sw_shield_spearmen:
    'h=furband.ochre b=hidecape.hide.red s=tallspot.white.dark w=broadspear g=savanna',
  sw_bowmen: 'h=hair b=dhoti.white.blue w=selfbow o=arrow x=quiverl.hide f=curls g=coast',
  sw_javelin_throwers: 'h=feathers2.white b=leopard.tan.brown w=javelins g=savanna',
  sw_armoured_retainers:
    'h=nasal+wrap.white b=mail.-.saffron s=dhal.dark.gold w=scimitar f=beard x=waist.saffron g=coast',
  sw_dhow_crews: 'h=wrapknot.red b=dhoti.blue.white w=shortspear x=rope.linen g=sea',
  sw_elite_archers:
    'h=tailturban.saffron.red b=qaba.white.saffron w=longbow o=arrows3 x=quiver.red,necklace.gold f=beard g=coast',
  sw_slingers: 'h=band.linen b=smock.white.blue w=sling.linen x=net.linen g=coast',
  sw_axe_warriors:
    'h=tuft b=bareshawl.ochre.red s=tall.brown.white.bars w=tangaxe x=beads.white g=savanna',
  sw_stone_city_guard:
    'h=furband.saffron.dark+crestfan.white b=leopard.ochre.black s=tall.dark.gold.zig w=broadspear x=beads.gold,necklace.gold g=stonecity',
  sw_mtepe: 'v=sewn sail=mat.linen.brown h=kufi.white',
  sw_war_dhow:
    'v=sambuk.brown.red sail=lateen.white.red.crescent t=archers,streamers tc=red.white h=turban.white f=beard',
  sw_ruler_guard:
    'h=turbanhelm.steel.crimson+av b=lammail.steel.crimson s=dhal.crimson.gold.crescent w=khanda f=beard x=cloak.white g=palace',
  sw_peasants: 'h=straw b=dhoti.white.brown w=fishspear x=net.linen g=coast',
  swahili_coastal_marines:
    'h=turban.red b=dhoti.white.red w=selfbow o=dagger x=crossbelt.hide,quiverl.red g=sea',
  swahili_waungwana_swordsmen:
    'h=kufi.white.gold b=qaba.white.gold s=smallround.crimson.gold.star8 w=sabre f=beard x=waist.crimson g=coast',
  southern_bantu_enclosure_spearmen:
    'h=feathers2.black.white b=hidecape.brown.linen s=tall.brown.white.lozenge w=leafspear x=beads.sky g=stonecity',
  southern_bantu_hunter_bowmen:
    'h=furband.tan b=hidecape.tan.brown w=hunterbow o=arrows3 x=quiverl.brown f=curls g=savanna',
  southern_bantu_household_spears:
    'h=mohawkfeather.white.red b=leopard.ochre.blue s=tallspot.black.white w=bullmace x=beads.gold,cloak.blue g=stonecity',
};
