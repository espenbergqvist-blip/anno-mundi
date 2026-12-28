/** Looks of the units of Europe and Byzantium. The short language is explained in ../look.ts.
 * h head, s shield (kind.colour.colour.sign), w weapon, m mount (kind.colour.gear), k elephant. */
export const EUROPE: Record<string, string> = {
  // Latin West
  lw_levy_spearmen: 'h=hood.brown s=round.brown.white w=spear',
  lw_town_militia: 'h=kettle s=heater.red.white.tower w=spear',
  lw_foot_sergeants: 'h=nasal s=kite.green.ochre.saltire w=wingspear',
  lw_dismounted_retainers: 'h=coif s=heater.blue.gold.lion w=sword',
  lw_militia_archers: 'h=cap.green w=selfbow',
  lw_javelin_skirmishers: 'h=band.red s=buckler w=javelins',
  lw_crossbowmen: 'h=kettle+av w=crossbow o=bolt',
  lw_mounted_sergeants:
    'h=ironcap s=heater.ochre.black.chevron w=spear m=horse.chestnut.tack.brown.tan',
  lw_household_cavalry: 'h=nasal+av s=kite.red.white.swirl w=lance m=horse.bay.tack.red.gold',
  lw_longbowmen: 'h=bascinet w=longbow',
  lw_handgunners: 'h=chaperon.red w=schioppo',
  lw_plate_men_at_arms: 'h=armet+plume.red w=poleaxe',
  lw_household_knights:
    'h=greathelm+crest.red s=heater.red.gold.eagle w=pennon.red m=horse.black.cloth.red.gold.eagle',
  lw_peasants: 'h=straw w=scythe',
  frankish_mounted_milites:
    'h=ironcap+av s=kite.blue.white.bend w=gonfanon.blue m=horse.grey.tack.blue.gold',
  frankish_communal_sergeants: 'h=ironcap+av s=heater.white.blue.pales w=gonfanon.red',
  frankish_ordonnance_lances: 'h=sallet+plume.white w=pennon.blue m=horse.white.plate.blue.gold',
  frankish_francs_archers: 'h=sallet w=longbow',
  frankish_coustiliers: 'h=barbute w=glaive m=horse.bay.chanfron.blue.white',
  frankish_routier_company: 'h=kettle.iron+scarf.red w=falchion s=buckler',
  german_ministeriales:
    'h=greathelm+horns.ochre s=heater.ochre.black.eagle w=lance m=horse.bay.cloth.ochre.black.eagle',
  german_order_brethren:
    'h=greathelm.steel.black s=heater.white.black.bigcross w=sword m=horse.white.cloth.white.black.cross',
  german_burgher_crossbowmen: 'h=beret.green w=cranequin o=bolt',
  german_landsknecht_pikemen: 'h=beret.red.white w=pike',
  german_town_halberdiers: 'h=kettle+scarf.red w=halberd',
  german_reisige: 'h=sallet w=lance m=horse.dun.chanfron.black.saffron',
  italian_communal_crossbowmen: 'h=chaperon.blue w=steelbow o=bolt',
  italian_pavesari: 'h=bascinet s=pavise.white.red.cross w=spear',
  italian_condottieri_lances: 'h=armet+crestfan.red w=pennon.green m=horse.black.plate.red.gold',
  italian_carroccio_guard: 'h=coif s=heater.white.red.bigcross w=gonfanon.white',
  italian_schioppo_handgunners: 'h=barbute w=arquebus',
  iberian_caballeros_villanos:
    'h=kettle s=heater.red.ochre.pales w=spear m=horse.chestnut.tack.red.ochre',
  iberian_almogavers: 'h=coif.hide w=javelins',
  iberian_jinetes: 'h=wrapknot.white s=adarga.hide.red w=javelin m=horse.white.tassel.red.gold',
  iberian_military_order_knights:
    'h=crossedhelm s=heater.white.crimson.sword w=lance m=horse.black.cloth.white.crimson.sword',
  iberian_concejo_militia: 'h=ironcap s=round.ochre.red.tower w=gonfanon.red',
  iberian_ballesteros_crossbowmen: 'h=kettle+scarf.white w=steelbow o=bolt',
  english_huscarls: 'h=spectacle+av w=daneaxe',
  english_select_fyrd: 'h=nasal s=round.white.red.quarter w=leafspear',
  english_billmen: 'h=sallet w=bill',
  english_arrayed_longbowmen: 'h=hood.green w=longbow',
  english_hobelars: 'h=bascinet w=spear m=pony.dun.tack.green.ochre',
  english_anglo_norman_knights:
    'h=nasal.steel.gold+av s=kite.red.ochre.zig w=pennon.white m=horse.bay.tack.red.white',
  // Norse and Gaelic
  ng_freeholder_levy: 'h=hair s=round.ochre.brown.half w=spear',
  ng_shield_wall_spearmen: 'h=spangen s=round.blue.white.swirl w=wingspear',
  ng_ship_crews: 'h=band.hide w=beardaxe s=round.red.black.quarter',
  ng_dane_axe_infantry: 'h=nasal w=daneaxe',
  ng_hird_warriors: 'h=spectacle s=round.black.gold.raven w=sword',
  ng_housecarls: 'h=nasal+av s=kite.green.gold.raven w=beardaxe',
  ng_archers: 'h=hood.teal w=selfbow',
  ng_gaelic_kern: 'h=hair w=javelins s=buckler.hide',
  ng_gaelic_horsemen: 'h=hair w=shortspear m=pony.bay.bare',
  ng_mounted_retainers:
    'h=spangen+cheeks.steel s=round.white.blue.swirl w=spear m=pony.palomino.tack.blue.white',
  ng_galloglass: 'h=bascinet w=sparth',
  ng_household_guard: 'h=spectacle.steel.gold+av s=round.crimson.gold.knot w=daneaxe',
  ng_peasants: 'h=feltcap.brown w=fishspear',
  norse_lendir_menn:
    'h=greathelm.steel.steel s=kite.red.gold.lion w=lance m=pony.black.tack.red.gold',
  norse_bondi_bowmen: 'h=earflap.brown.tan w=flatbow',
  norse_birkebeinar: 'h=pointhood.grey s=round.tan.brown.tree w=axe',
  norse_herremaend:
    'h=bascinet+feather.red s=heater.ochre.blue.lion w=pennon.ochre m=horse.grey.cloth.red.white.cross',
  norse_kalmar_crossbowmen: 'h=kettle w=crossbow o=bolt',
  brythonic_gwynedd_spearmen: 'h=hair w=longspear',
  brythonic_breton_horsemen: 'h=nasal w=javelins m=horse.roan.tack.white.black s=buckler',
  gaelic_welsh_bowmen: 'h=hood.red w=longbow',
  gaelic_lucht_tighe: 'h=coif s=round.green.gold.knot w=sword',
  gaelic_hobelars: 'h=ironcap w=longspear m=pony.grey.tack.saffron.green',
  // Slavic lands and Hungary
  sc_levy_spearmen: 'h=feltcap.linen s=rect.brown.ochre.sun w=spear',
  sc_gord_garrison: 'h=nasal s=kite.ochre.red.bars w=wingspear',
  sc_axemen: 'h=furcap.green.brown s=round.green.white.wheel w=axe',
  sc_druzhina_foot: 'h=shishak s=kite.crimson.gold.trident w=sword',
  sc_archers: 'h=furcap.blue.brown w=hornbow',
  sc_javelin_skirmishers: 'h=pointhood.brown w=javelins s=round.brown.ochre.rings',
  sc_light_horsemen: 'h=furcap.red.dark w=spear m=horse.dun.tack.green.red',
  sc_magyar_horse_archers: 'h=kalpak.white.brown w=hornbow m=horse.palomino.tack.red.gold',
  sc_druzhina_cavalry: 'h=shishak+av s=kite.red.gold.trident w=lance m=horse.bay.tack.red.gold',
  sc_royal_retinue:
    'h=nasal.steel.gold+av+plume.red s=kite.white.red.patty w=gonfanon.red m=horse.white.tack.red.gold',
  sc_town_crossbowmen: 'h=hood.blue w=crossbow o=bolt',
  sc_princely_guard:
    'h=facemail s=kite.crimson.gold.lion w=pennon.crimson m=horse.black.scale.steel.gold',
  sc_peasants: 'h=feltcap.grey w=warscythe',
  west_slavic_knightly_banner:
    'h=bascinet+plume.white s=tarch.red.white.eagle w=standard.red m=horse.grey.cloth.red.white.eagle',
  west_slavic_flailmen: 'h=hood.linen s=paviserow.red.gold.cup w=flail',
  east_slavic_town_regiment: 'h=nasal+av s=kite.green.white.moonstar w=broadspear',
  east_slavic_boyar_horsemen: 'h=shishak+av+feather.white w=sabre m=horse.chestnut.tassel.red.gold',
  east_slavic_pishchalniki: 'h=furcap.red.brown w=arquebus',
  east_slavic_ushkuiniki_axemen: 'h=ironcap w=bardiche',
  east_slavic_pomeshchik_horse_archers:
    'h=kulahhelm.steel.gold w=bigreflex m=horse.bay.tassel.green.gold',
  south_slavic_vlastela_cavalry:
    'h=bascinet+feather.red s=heater.red.white.eagle w=pennon.red m=horse.black.mail.red.gold',
  south_slavic_highland_spearmen: 'h=feltcap.black s=round.tan.red.rings w=spear',
  south_slavic_highland_bowmen: 'h=feltcap.white w=reflexbow',
  south_slavic_pronija_lancers:
    'h=byzhelm.steel.white s=wing.crimson.gold.bend w=lance m=horse.bay.tack.crimson.gold',
  south_slavic_boyar_macemen: 'h=shishak.steel.bronze s=heater.purple.gold.eagle w=mace',
  magyar_szekely_borderers: 'h=kalpak.black.grey w=shortbow m=pony.black.tack.green.red',
  magyar_banderial_knights:
    'h=hounskull+feather.white s=tarch.red.white.bars w=standard.green m=horse.bay.cloth.green.white.cross',
  magyar_black_army_gunners: 'h=sallet w=arquebus',
  magyar_huszar_lancers:
    'h=peakcap.red.white s=wing.red.black.bars w=hooklance m=horse.grey.tassel.red.gold',
  magyar_black_army_pavisiers: 'h=barbute s=paviserow.black.gold.raven w=broadspear',
  magyar_castle_warriors: 'h=nasal s=round.red.white.bars w=leafspear',
  finnic_ski_archers: 'h=earflap.grey.white w=flatbow',
  finnic_sea_raiders: 'h=ironcap s=round.white.blue.wheel w=sword',
  finnic_hillfort_spearmen: 'h=earflap.brown.tan s=round.brown.white.lozenge w=barbspear',
  baltic_lithuanian_riders:
    'h=kalpak.brown.tan s=ridge.white.red.tower w=javelins m=pony.dun.tack.brown.red',
  baltic_sambian_warriors: 'h=nasal s=ridge.green.white.sun w=axe',
  baltic_bajorai_lancers:
    'h=shishak.steel.bronze+av s=ridge.red.white.lion w=pennon.red m=horse.palomino.tassel.crimson.gold',
  // Byzantium and the Caucasus
  bc_thematic_levy: 'h=feltcap.linen s=oval.green.ochre.patty w=spear',
  bc_skoutatoi: 'h=byzhelm.steel.red s=oval.red.gold.wheel w=wingspear',
  bc_menavlatoi: 'h=ironcap+lamav.steel w=menavlon',
  bc_varangian_guard: 'h=spangen.gold.crimson+av w=daneaxe',
  bc_psiloi: 'h=hair s=buckler.red.white w=javelins',
  bc_toxotai: 'h=phrygian w=hornbow',
  bc_trapezitai: 'h=turban.white s=smallround.teal.gold w=javelins m=horse.dun.tack.teal.gold',
  bc_kavallarioi:
    'h=byzhelm.steel.white+av s=kite.blue.gold.star8 w=lance m=horse.bay.tack.blue.gold',
  bc_armenian_azat:
    'h=nasal+av+crest.red s=kite.red.white.patty w=lance m=horse.black.tack.red.gold',
  bc_georgian_aznauri:
    'h=shishak+av s=round.white.crimson.cross w=pennon.crimson m=horse.white.tassel.crimson.gold',
  bc_kataphraktoi: 'h=facemail+plume.red w=mace m=horse.black.lam.steel.gold',
  bc_latin_mercenaries:
    'h=nasal s=kite.ochre.red.lozenge w=gonfanon.red m=horse.chestnut.tack.ochre.red',
  bc_household_guard:
    'h=byzhelm.gold.white+av s=oval.purple.gold.patty w=goldmace m=horse.white.scale.gold.purple',
  bc_peasants: 'h=straw w=pitchfork',
  greek_pronoiarioi:
    'h=byzhelm.steel.crimson+av s=wing.white.crimson.patty w=lance m=horse.bay.tassel.crimson.gold',
  greek_akritai: 'h=wrapknot.white s=oval.green.white.star8 w=broadspear',
  greek_tzakones: 'h=phrygian.blue w=crossbow o=bolt',
  greek_tourkopouloi: 'h=kalpak.white.red w=reflexbow m=pony.bay.tack.blue.gold',
  greek_tzangratores: 'h=ironcap+scarf.white w=heavybow o=bolt',
  greek_archontopouloi: 'h=byzhelm.gold.crimson s=kite.crimson.gold.eagle w=longsword',
  caucasian_monaspa:
    'h=kulahhelm+av s=round.crimson.gold.star w=lance m=horse.black.scale.steel.crimson',
  caucasian_highland_archers: 'h=earflap.black.grey w=hornbow',
  caucasian_qipchaq_horse_archers: 'h=kalpak.red.dark w=bigreflex m=pony.dun.felt.red.white',
  caucasian_alan_lancers:
    'h=shishak+tail.black s=round.blue.white.swirl6 w=pennon.blue m=horse.grey.tassel.blue.white',
  caucasian_mtieli_spearmen: 'h=feltcap.white s=buckler.iron w=shortspear',
};
