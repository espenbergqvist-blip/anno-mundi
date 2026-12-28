/** Looks of the units of Europe and Byzantium. The short language is explained in ../look.ts. */
export const EUROPE: Record<string, string> = {
  // Latin West
  lw_levy_spearmen: 'h=hood.brown b=tunic.tan s=round.brown.white w=spear f=stubble g=field',
  lw_town_militia: 'h=kettle b=gambeson.linen s=heater.red.white.tower w=spear f=moustache g=town',
  lw_foot_sergeants: 'h=nasal b=mail.-.green s=kite.green.ochre.saltire w=wingspear f=beard',
  lw_dismounted_retainers:
    'h=coif b=surcoat.blue.gold.lion s=heater.blue.gold.lion w=sword x=cloak.crimson g=castle',
  lw_militia_archers: 'h=cap.green b=work.linen w=selfbow o=arrow x=quiverl.hide g=field',
  lw_javelin_skirmishers: 'h=band.red b=work.tan.brown s=buckler w=javelins f=beard g=hills',
  lw_crossbowmen: 'h=kettle+av b=gambeson.saffron w=crossbow o=bolt x=dagger.steel',
  lw_mounted_sergeants:
    'h=ironcap b=gambeson.brown s=heater.ochre.black.chevron w=spear m=horse.chestnut.tack.brown.tan f=moustache',
  lw_household_cavalry:
    'h=nasal+av b=mail.-.red s=kite.red.white.swirl w=lance m=horse.bay.tack.red.gold g=castle',
  lw_mangonel_crew: 'h=hood.green b=work.tan e=treb',
  lw_longbowmen: 'h=bascinet b=jack.white.red w=longbow o=arrows3 x=dagger.steel g=field',
  lw_handgunners: 'h=chaperon.red b=doublet.blue.gold w=schioppo o=match g=town',
  lw_plate_men_at_arms: 'h=armet+plume.red b=plate w=poleaxe x=belt.crimson g=castle',
  lw_cog: 'v=cog sail=square.white.red.cross t=topcastle h=hood.brown',
  lw_war_galley: 'v=galley sail=lateen.white.red t=oars,banner tc=red.white h=kettle',
  lw_household_knights:
    'h=greathelm+crest.red b=surcoat.red.gold.eagle s=heater.red.gold.eagle w=pennon.red m=horse.black.cloth.red.gold.eagle g=castle',
  lw_peasants: 'h=straw b=work.linen.brown w=scythe f=beard g=field',
  frankish_mounted_milites:
    'h=ironcap+av b=maillong s=kite.blue.white.bend w=gonfanon.blue m=horse.grey.tack.blue.gold g=castle',
  frankish_communal_sergeants:
    'h=ironcap+av b=gambeson.linen.blue s=heater.white.blue.pales w=gonfanon.red f=stubble g=town',
  frankish_ordonnance_lances:
    'h=sallet+plume.white b=fluted w=pennon.blue m=horse.white.plate.blue.gold g=castle',
  frankish_francs_archers: 'h=sallet b=brig.red w=longbow o=arrow x=sword.steel g=field',
  frankish_coustiliers: 'h=barbute b=halfplate.steel.blue w=glaive m=horse.bay.chanfron.blue.white',
  frankish_routier_company:
    'h=kettle.iron+scarf.red b=brigblack.dark w=falchion s=buckler f=beard,droop x=furcloak.brown g=hills',
  german_ministeriales:
    'h=greathelm+horns.ochre b=surcoat.ochre.black.eagle s=heater.ochre.black.eagle w=lance m=horse.bay.cloth.ochre.black.eagle g=castle',
  german_order_brethren:
    'h=greathelm.steel.black b=surcoat.white.black.bigcross s=heater.white.black.bigcross w=sword m=horse.white.cloth.white.black.cross g=castle',
  german_burgher_crossbowmen: 'h=beret.green b=parti.red.white w=cranequin o=bolt g=town',
  german_landsknecht_pikemen:
    'h=beret.red.white b=slashed.red.saffron w=pike f=moustache x=dagger.steel g=camp',
  german_town_halberdiers: 'h=kettle+scarf.red b=halfplate.steel.green w=halberd g=town',
  german_reisige:
    'h=sallet b=halfplate.steel.black w=lance m=horse.dun.chanfron.black.saffron g=hills',
  italian_communal_crossbowmen:
    'h=chaperon.blue b=brig.blue.gold w=steelbow o=bolt x=pavise.red.cross g=town',
  italian_pavesari: 'h=bascinet b=mail.-.red s=pavise.white.red.cross w=spear g=town',
  italian_condottieri_lances:
    'h=armet+crestfan.red b=plate w=pennon.green m=horse.black.plate.red.gold g=hills',
  italian_carroccio_guard:
    'h=coif b=surcoat.white.red.bigcross s=heater.white.red.bigcross w=gonfanon.white g=cart,town',
  italian_schioppo_handgunners: 'h=barbute b=doublet.crimson.white w=arquebus o=match g=town',
  italian_great_galley:
    'v=greatgalley sail=lateen3.white.red t=oars,banner tc=crimson.gold h=chaperon.red',
  iberian_caballeros_villanos:
    'h=kettle b=gambeson.ochre s=heater.red.ochre.pales w=spear m=horse.chestnut.tack.red.ochre g=hills',
  iberian_almogavers:
    'h=coif.hide b=leather.hide.tan w=javelins x=furcollar.brown f=beard,droop g=hills',
  iberian_jinetes:
    'h=wrapknot.white b=brig.green.gold s=adarga.hide.red w=javelin m=horse.white.tassel.red.gold g=hills',
  iberian_military_order_knights:
    'h=crossedhelm b=surcoat.white.crimson.sword s=heater.white.crimson.sword w=lance m=horse.black.cloth.white.crimson.sword g=castle',
  iberian_concejo_militia:
    'h=ironcap b=tunictrim.green.ochre s=round.ochre.red.tower w=gonfanon.red g=town',
  iberian_ballesteros_crossbowmen:
    'h=kettle+scarf.white b=gambeson.linen.red w=steelbow o=bolt f=goatee g=castle',
  english_huscarls: 'h=spectacle+av b=mail.-.blue w=daneaxe f=droop,long x=cloak.blue g=hall',
  english_select_fyrd:
    'h=nasal b=leather.hide.ochre s=round.white.red.quarter w=leafspear f=moustache g=field',
  english_billmen: 'h=sallet b=jack.linen.red w=bill g=field',
  english_arrayed_longbowmen:
    'h=hood.green b=tunic.brown.green w=longbow o=arrow x=quiverl.linen g=field',
  english_hobelars: 'h=bascinet b=aketon.linen w=spear m=pony.dun.tack.green.ochre g=hills',
  english_anglo_norman_knights:
    'h=nasal.steel.gold+av b=maillong s=kite.red.ochre.zig w=pennon.white m=horse.bay.tack.red.white g=castle',
  // Norse and Gaelic
  ng_freeholder_levy:
    'h=hair b=tunic.brown.linen s=round.ochre.brown.half w=spear f=beard,long,blond g=fjord',
  ng_shield_wall_spearmen:
    'h=spangen b=leather.hide.blue s=round.blue.white.swirl w=wingspear f=beard,blond g=fjord',
  ng_ship_crews:
    'h=band.hide b=smock.teal w=beardaxe s=round.red.black.quarter f=beard,braids g=sea',
  ng_dane_axe_infantry: 'h=nasal b=mail.-.green w=daneaxe f=longbeard,redhair g=hills',
  ng_hird_warriors:
    'h=spectacle b=mail.-.red s=round.black.gold.raven w=sword f=longbeard x=cloak.crimson g=hall',
  ng_housecarls:
    'h=nasal+av b=maillong s=kite.green.gold.raven w=beardaxe f=droop,blond x=belt.gold g=hall',
  ng_archers: 'h=hood.teal b=tunic.green.linen w=selfbow o=arrow f=beard x=quiverl.brown g=forest',
  ng_gaelic_kern:
    'h=hair b=leine.saffron.brown w=javelins s=buckler.hide f=long,moustache,redhair g=hills',
  ng_gaelic_horsemen:
    'h=hair b=leine.saffron.green w=shortspear m=pony.bay.bare f=long,beard g=hills',
  ng_mounted_retainers:
    'h=spangen+cheeks.steel b=mail.-.blue s=round.white.blue.swirl w=spear m=pony.palomino.tack.blue.white f=beard g=fjord',
  ng_ram_crew: 'h=cap.brown b=work.tan e=ram f=beard,blond',
  ng_galloglass: 'h=bascinet b=aketon.saffron w=sparth f=droop,redhair g=hills',
  ng_longship: 'v=snekkja sail=square.red.white.pales t=oars,shields tc=red.ochre h=nasal f=beard',
  ng_knarr: 'v=knarr sail=square.linen.brown t=cargo h=hood.brown f=beard',
  ng_household_guard:
    'h=spectacle.steel.gold+av b=lammail.steel.gold s=round.crimson.gold.knot w=daneaxe f=longbeard x=furcloak.brown,badge.gold.raven g=hall',
  ng_peasants: 'h=feltcap.brown b=work.linen.brown w=fishspear f=beard,redhair g=fjord',
  norse_lendir_menn:
    'h=greathelm.steel.steel b=surcoat.red.gold.lion s=kite.red.gold.lion w=lance m=pony.black.tack.red.gold f=beard g=fjord',
  norse_bondi_bowmen:
    'h=earflap.brown.tan b=furcoat.brown.tan w=flatbow o=arrows3 f=beard,blond g=forest',
  norse_birkebeinar:
    'h=pointhood.grey b=furcoat.grey.white s=round.tan.brown.tree w=axe f=beard g=snow,ski',
  norse_herremaend:
    'h=bascinet+feather.red b=platecoat.steel.red.cross s=heater.ochre.blue.lion w=pennon.ochre m=horse.grey.cloth.red.white.cross g=castle',
  norse_kalmar_crossbowmen:
    'h=kettle b=brig.teal.gold w=crossbow o=bolt f=moustache,blond g=castle',
  norse_skeid_longship:
    'v=skeid sail=square.white.red.raven t=oars2,shields tc=gold.black h=spangen f=beard',
  brythonic_gwynedd_spearmen:
    'h=hair b=tunictrim.red.white w=longspear f=moustache x=scarf.green g=mountains',
  brythonic_breton_horsemen:
    'h=nasal b=scale.steel.white w=javelins m=horse.roan.tack.white.black s=buckler f=droop g=coast',
  gaelic_welsh_bowmen: 'h=hood.red b=leine.linen.green w=longbow o=arrow f=moustache g=mountains',
  gaelic_lucht_tighe:
    'h=coif b=aketon.saffron s=round.green.gold.knot w=sword f=longbeard,redhair x=cloak.green g=hall',
  gaelic_hobelars:
    'h=ironcap b=aketon.linen w=longspear m=pony.grey.tack.saffron.green f=beard,redhair g=hills',
  // Slavic lands and Hungary
  sc_levy_spearmen:
    'h=feltcap.linen b=tunictrim.linen.red s=rect.brown.ochre.sun w=spear f=beard,blond g=village',
  sc_gord_garrison:
    'h=nasal b=leather.hide.linen s=kite.ochre.red.bars w=wingspear f=beard g=palisade',
  sc_axemen:
    'h=furcap.green.brown b=tunictrim.brown.ochre s=round.green.white.wheel w=axe f=longbeard g=forest',
  sc_druzhina_foot:
    'h=shishak b=mail.-.crimson s=kite.crimson.gold.trident w=sword f=beard x=cloak.blue g=palisade',
  sc_archers:
    'h=furcap.blue.brown b=coat.linen.red w=hornbow o=arrow x=quiver.red f=moustache g=forest',
  sc_javelin_skirmishers:
    'h=pointhood.brown b=smock.linen w=javelins s=round.brown.ochre.rings g=forest',
  sc_light_horsemen:
    'h=furcap.red.dark b=coat.green.ochre w=spear m=horse.dun.tack.green.red f=moustache g=forest',
  sc_magyar_horse_archers:
    'h=kalpak.white.brown b=coat.red.gold w=hornbow m=horse.palomino.tack.red.gold f=braids,droop x=quiver.gold g=steppe',
  sc_druzhina_cavalry:
    'h=shishak+av b=lamellar.steel.red s=kite.red.gold.trident w=lance m=horse.bay.tack.red.gold f=beard g=forest',
  sc_royal_retinue:
    'h=nasal.steel.gold+av+plume.red b=lammail.steel.gold s=kite.white.red.patty w=gonfanon.red m=horse.white.tack.red.gold f=beard g=castle',
  sc_stone_thrower_crew: 'h=feltcap.brown b=smock.linen e=basket f=beard',
  sc_town_crossbowmen: 'h=hood.blue b=gambeson.linen.blue w=crossbow o=bolt g=town',
  sc_river_boats: 'v=dugout sail=none t=oars h=feltcap.linen f=beard',
  sc_sea_lodya: 'v=lodya sail=square.white.red.sun t=oars h=shishak f=beard',
  sc_princely_guard:
    'h=facemail b=ghulam.crimson.gold s=kite.crimson.gold.lion w=pennon.crimson m=horse.black.scale.steel.gold x=cloak.crimson g=castle',
  sc_peasants: 'h=feltcap.grey b=smock.linen.red w=warscythe f=longbeard g=village',
  west_slavic_knightly_banner:
    'h=bascinet+plume.white b=platecoat.steel.red.eagle s=tarch.red.white.eagle w=standard.red m=horse.grey.cloth.red.white.eagle g=field',
  west_slavic_war_wagons:
    'h=kettle b=gambeson.linen.black w=gonne f=droop e=wagon.red.gold g=field',
  west_slavic_flailmen:
    'h=hood.linen b=jack.brown.black s=paviserow.red.gold.cup w=flail f=beard g=field',
  east_slavic_town_regiment:
    'h=nasal+av b=lamellar.iron.green s=kite.green.white.moonstar w=broadspear f=beard g=town',
  east_slavic_boyar_horsemen:
    'h=shishak+av+feather.white b=mirror.red.gold w=sabre m=horse.chestnut.tassel.red.gold f=longbeard x=quiver.gold g=forest',
  east_slavic_pishchalniki:
    'h=furcap.red.brown b=frogged.red.gold w=arquebus o=bardiche f=beard g=town',
  east_slavic_ushkuiniki_axemen: 'h=ironcap b=mail.-.linen w=bardiche f=longbeard,redhair g=river',
  east_slavic_pomeshchik_horse_archers:
    'h=kulahhelm.steel.gold b=indquilt.green.red w=bigreflex m=horse.bay.tassel.green.gold f=beard x=quiver.red g=forest',
  east_slavic_porok_crew: 'h=furcap.brown.tan b=coat.tan.brown e=logframe f=beard',
  south_slavic_vlastela_cavalry:
    'h=bascinet+feather.red b=platecoat.steel.blue.eagle s=heater.red.white.eagle w=pennon.red m=horse.black.mail.red.gold f=droop g=mountains',
  south_slavic_highland_spearmen:
    'h=feltcap.black b=furcoat.white.brown s=round.tan.red.rings w=spear f=droop g=mountains',
  south_slavic_highland_bowmen:
    'h=feltcap.white b=furcoat.brown.linen w=reflexbow o=arrow f=moustache x=quiverl.red g=mountains',
  south_slavic_pronija_lancers:
    'h=byzhelm.steel.white b=scale.steel.crimson s=wing.crimson.gold.bend w=lance m=horse.bay.tack.crimson.gold f=beard g=mountains',
  south_slavic_boyar_macemen:
    'h=shishak.steel.bronze b=mail.-.purple s=heater.purple.gold.eagle w=mace f=longbeard x=cloak.purple g=castle',
  magyar_szekely_borderers:
    'h=kalpak.black.grey b=furcoat.green.tan w=shortbow m=pony.black.tack.green.red f=droop g=mountains',
  magyar_banderial_knights:
    'h=hounskull+feather.white b=platecoat.steel.green.cross s=tarch.red.white.bars w=standard.green m=horse.bay.cloth.green.white.cross g=castle',
  magyar_black_army_gunners: 'h=sallet b=brigblack.black w=arquebus o=match f=moustache g=town',
  magyar_huszar_lancers:
    'h=peakcap.red.white b=frogged.blue.gold s=wing.red.black.bars w=hooklance m=horse.grey.tassel.red.gold f=droop x=pelt.ochre g=steppe',
  magyar_black_army_pavisiers:
    'h=barbute b=halfplate.steel.black s=paviserow.black.gold.raven w=broadspear g=town',
  magyar_castle_warriors:
    'h=nasal b=frogged.brown.linen s=round.red.white.bars w=leafspear f=droop g=castle',
  finnic_ski_archers:
    'h=earflap.grey.white b=furcoat.tan.white w=flatbow o=bonearrow f=beard,blond x=quiverl.brown g=snow,ski',
  finnic_sea_raiders:
    'h=ironcap b=tunictrim.blue.white s=round.white.blue.wheel w=sword f=beard,blond x=cloak.brown g=sea',
  finnic_hillfort_spearmen:
    'h=earflap.brown.tan b=tunictrim.linen.blue s=round.brown.white.lozenge w=barbspear f=beard,blond g=palisade',
  baltic_lithuanian_riders:
    'h=kalpak.brown.tan b=coat.brown.red s=ridge.white.red.tower w=javelins m=pony.dun.tack.brown.red f=moustache,blond g=forest',
  baltic_sambian_warriors:
    'h=nasal b=tunictrim.white.green s=ridge.green.white.sun w=axe f=longbeard,blond g=forest',
  baltic_bajorai_lancers:
    'h=shishak.steel.bronze+av b=brig.crimson.gold s=ridge.red.white.lion w=pennon.red m=horse.palomino.tassel.crimson.gold f=moustache,blond g=forest',
  // Byzantium and the Caucasus
  bc_thematic_levy:
    'h=feltcap.linen b=tunictrim.green.linen s=oval.green.ochre.patty w=spear f=beard g=village',
  bc_skoutatoi:
    'h=byzhelm.steel.red b=klivanion.hide.red s=oval.red.gold.wheel w=wingspear f=beard g=town',
  bc_menavlatoi: 'h=ironcap+lamav.steel b=klivanion.steel.blue w=menavlon f=beard g=hills',
  bc_varangian_guard:
    'h=spangen.gold.crimson+av b=mail.-.crimson w=daneaxe f=longbeard,blond x=cloak.crimson,badge.gold.raven g=town',
  bc_psiloi: 'h=hair b=tunictrim.white.red s=buckler.red.white w=javelins g=mountains',
  bc_toxotai: 'h=phrygian b=tunictrim.saffron.red w=hornbow o=arrow x=quiver.red f=beard',
  bc_trapezitai:
    'h=turban.white b=tunictrim.teal.gold s=smallround.teal.gold w=javelins m=horse.dun.tack.teal.gold f=beard g=mountains',
  bc_kavallarioi:
    'h=byzhelm.steel.white+av b=klivanion.steel.blue s=kite.blue.gold.star8 w=lance m=horse.bay.tack.blue.gold f=beard g=hills',
  bc_armenian_azat:
    'h=nasal+av+crest.red b=scale.bronze.red s=kite.red.white.patty w=lance m=horse.black.tack.red.gold f=longbeard g=mountains',
  bc_georgian_aznauri:
    'h=shishak+av b=scale.steel.crimson s=round.white.crimson.cross w=pennon.crimson m=horse.white.tassel.crimson.gold f=droop g=mountains',
  bc_kataphraktoi:
    'h=facemail+plume.red b=klivanion.steel.purple w=mace m=horse.black.lam.steel.gold g=hills',
  bc_trebuchet_crew: 'h=phrygian.blue b=work.white e=polymast f=beard',
  bc_latin_mercenaries:
    'h=nasal b=mail.-.ochre s=kite.ochre.red.lozenge w=gonfanon.red m=horse.chestnut.tack.ochre.red f=clean g=hills',
  bc_dromon: 'v=dromon sail=lateen2.red.gold t=oars2,fire h=byzhelm',
  bc_chelandion: 'v=chelandion sail=lateen.white.purple t=oars h=turban.white',
  bc_household_guard:
    'h=byzhelm.gold.white+av b=klivanion.gold.purple s=oval.purple.gold.patty w=goldmace m=horse.white.scale.gold.purple x=cloak.purple g=town',
  bc_peasants: 'h=straw b=smock.linen.red w=pitchfork f=beard g=village',
  greek_pronoiarioi:
    'h=byzhelm.steel.crimson+av b=lamellar.gold.crimson s=wing.white.crimson.patty w=lance m=horse.bay.tassel.crimson.gold f=longbeard g=town',
  greek_akritai:
    'h=wrapknot.white b=klivanion.bronze.green s=oval.green.white.star8 w=broadspear f=beard,droop g=mountains',
  greek_tzakones: 'h=phrygian.blue b=lacquer.dark.blue w=crossbow o=bolt f=beard g=sea',
  greek_tourkopouloi:
    'h=kalpak.white.red b=coat.blue.gold w=reflexbow m=pony.bay.tack.blue.gold f=droop x=badge.white.patty g=hills',
  greek_tzangratores:
    'h=ironcap+scarf.white b=klivanion.hide.saffron w=heavybow o=bolt f=beard g=walls',
  greek_archontopouloi:
    'h=byzhelm.gold.crimson b=scale.gold.crimson s=kite.crimson.gold.eagle w=longsword x=cloak.white g=town',
  caucasian_monaspa:
    'h=kulahhelm+av b=lammail.gold.red s=round.crimson.gold.star w=lance m=horse.black.scale.steel.crimson f=droop x=cloak.white g=mountains',
  caucasian_highland_archers:
    'h=earflap.black.grey b=furcoat.brown.white w=hornbow o=arrow f=longbeard g=mountains',
  caucasian_qipchaq_horse_archers:
    'h=kalpak.red.dark b=coat.saffron.red w=bigreflex m=pony.dun.felt.red.white f=droop x=quiver.red g=mountains',
  caucasian_alan_lancers:
    'h=shishak+tail.black b=scale.iron.blue s=round.blue.white.swirl6 w=pennon.blue m=horse.grey.tassel.blue.white f=moustache g=mountains',
  caucasian_mtieli_spearmen:
    'h=feltcap.white b=mail.-.black s=buckler.iron w=shortspear f=beard x=furcloak.black g=mountains',
};
