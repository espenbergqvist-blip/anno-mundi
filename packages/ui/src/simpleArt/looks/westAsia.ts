/** Looks of the units of the Muslim lands of the west and east, Iran, the Turks and the steppe.
 * h head, s shield (kind.colour.colour.sign), w weapon, m mount (kind.colour.gear), k elephant. */
export const WEST_ASIA: Record<string, string> = {
  aa_city_militia: 'h=turban.white s=smallround.green.white.star8 w=spear',
  aa_frontier_volunteers: 'h=tailturban.white.green s=lamt.white.green.star w=leafspear',
  aa_spear_infantry: 'h=nasal+wrap.white s=oval.blue.gold.star8 w=broadspear',
  aa_saqaliba_guard: 'h=spangen.gold.red+av s=kite.green.gold.star8 w=sword',
  aa_archers: 'h=turban.saffron w=hornbow',
  aa_sudanese_archers: 'h=band.white w=selfbow',
  aa_berber_light_cavalry:
    'h=litham.white s=lamt.white.red w=javelins m=horse.dun.tack.indigo.white',
  aa_camel_riders: 'h=litham.indigo w=lance m=camel.-.-.red.white',
  aa_arab_lancers:
    'h=nasal.steel.gold+scarf.white s=round.white.red.crescent w=tuglance.black m=horse.grey.tassel.red.gold',
  aa_ghulam_cavalry: 'h=turbanhelm+av s=sipar.blue.gold w=bullmace m=horse.black.tassel.blue.gold',
  aa_naffatun: 'h=hood.brown w=pot',
  aa_mamluk_cavalry:
    'h=turbanhelm.steel.saffron+av s=sipar.red.gold.cup w=lance m=horse.white.scale.steel.red',
  aa_household_guard:
    'h=kulahhelm.gold.white+av s=sipar.green.gold.star8 w=goldmace m=horse.white.lam.gold.green',
  aa_peasants: 'h=turban.linen w=hoe',
  arab_bedouin_riders: 'h=litham.white w=lance m=horse.white.tassel.red.black',
  arab_ahdath_militia: 'h=kufi.red.white s=smallround.white.red w=sword',
  arab_hujariyya:
    'h=nasal.gold.green+av s=kite.white.green.crescent w=gonfanon.green m=horse.bay.cloth.green.gold.star8',
  arab_armenian_archers: 'h=phrygian.blue w=bigreflex',
  andalusi_jund_horsemen:
    'h=ironcap+scarf.red s=round.saffron.red.star8 w=lance m=horse.palomino.tack.saffron.red',
  andalusi_frontier_garrison: 'h=nasal+av s=kite.saffron.green.bars w=leafspear',
  andalusi_crossbowmen: 'h=pointhood.white w=crossbow o=bolt',
  andalusi_nasrid_javelin_horse:
    'h=bigturban.white.red s=adarga.white.red.crescent w=javelin m=horse.black.tassel.red.gold',
  andalusi_bahriyyun_marines: 'h=band.blue w=hornbow',
  berber_murabit_spearmen: 'h=litham.indigo s=lamt.linen.indigo.star8 w=longspear',
  berber_zanata_horse: 'h=wrapknot.white s=adarga.hide.white w=javelins m=horse.bay.bare',
  berber_highland_infantry: 'h=pointhood.brown s=hide.hide.red w=shortspear',
  berber_lamt_shield_spearmen: 'h=litham.black s=lamt.white.black.lozenge w=broadspear',
  berber_kutama_horsemen:
    'h=turban.green s=round.green.white.star w=spear m=horse.grey.tack.green.white',
  berber_ghuzz_horse_archers: 'h=kalpak.red.brown w=bigreflex m=horse.chestnut.tassel.red.gold',
  persian_asawira: 'h=kulahhelm+av s=sipar.steel.gold.sun w=lance m=horse.black.scale.steel.gold',
  persian_gilani_javelinmen: 'h=feltcap.brown s=daylam.green.white.zig w=zupin',
  persian_ayyar_brotherhood: 'h=kulah.white.red w=dagger s=buckler',
  persian_tirandaz: 'h=kulah.saffron.green w=reflexbow',
  persian_dihqan_horse:
    'h=kulah.white.blue s=sipar.gold.red w=sword m=horse.chestnut.tassel.blue.gold',
  kurdish_mounted_lancers:
    'h=turbanhelm.steel.red s=wicker.red.black w=lance m=horse.bay.tassel.red.black',
  kurdish_highland_foot: 'h=tasselwrap.black.white s=wicker.ochre.black w=javelins',
  kurdish_fortress_archers: 'h=tasselwrap.crimson.white w=hornbow',
  pt_town_spearmen: 'h=turban.white s=smallround.red.gold.star8 w=spear',
  pt_daylami_infantry: 'h=hair s=daylam.red.gold w=zupin',
  pt_daylami_guard: 'h=spangen+av s=daylam.blue.gold.star8 w=tabar',
  pt_foot_archers: 'h=kufi.brown.white w=shortbow',
  pt_khurasani_archers: 'h=nasal+wrap.saffron w=bigreflex',
  pt_naffatun: 'h=pointhood.red w=glasspot',
  pt_turkmen_horse_archers: 'h=kalpak.white.dark w=reflexbow m=horse.palomino.felt.red.gold',
  pt_kurdish_horsemen:
    'h=tasselwrap.black.red w=spear s=wicker.saffron.red m=pony.chestnut.tack.black.red',
  pt_ghulam_cavalry: 'h=shishak+av w=bullmace s=wicker.blue.gold m=horse.bay.scale.steel.red',
  pt_palace_ghulams: 'h=kulahhelm.gold.red+av w=goldmace m=horse.white.lam.gold.crimson',
  pt_war_elephants: 'k=1 h=turbanhelm w=spear',
  pt_household_ghulams:
    'h=facemail.gold.crimson+plume.white s=sipar.crimson.gold w=pennon.crimson m=horse.black.mail.crimson.gold',
  pt_peasants: 'h=kufi.brown.linen w=spade',
  turko_persian_iqta_horsemen:
    'h=turbanhelm.steel.blue s=wicker.blue.red w=lance m=horse.dun.tassel.blue.red',
  turko_persian_hindustani_infantry: 'h=pagri.white.red s=dhal.dark.gold w=spear',
  turko_persian_sultan_mounted_archers:
    'h=shishak+scarf.red w=hornbow m=horse.grey.tassel.green.gold',
  turko_persian_jandar_mace_guard: 'h=kulahhelm+av w=goldmace',
  turko_persian_charkh_andaz: 'h=kulah.white.crimson w=heavybow o=bolt',
  turko_persian_ghazi_volunteers:
    'h=tailturban.white.red s=smallround.red.white.crescent w=scimitar',
  // the steppe
  st_camp_spearmen: 'h=furcap.brown.tan s=hide.hide.red w=spear',
  st_foot_archers: 'h=earflap.tan.brown w=reflexbow',
  st_horse_archers: 'h=mongolhat.blue.brown w=reflexbow m=pony.dun.tack.red.ochre',
  st_mounted_lancers: 'h=steppehelm s=wicker.red.blue w=hooklance m=pony.bay.tack.blue.red',
  st_armoured_retinue: 'h=steppehelm+lamav.steel w=tuglance.black m=horse.black.lam.steel.red',
  st_levy_riders: 'h=earflap.brown.white w=spear m=pony.chestnut.bare',
  st_heavy_horse_archers: 'h=steppehelm.steel.red+av w=bigreflex m=pony.grey.felt.saffron.red',
  st_camel_riders: 'h=kalpak.white.black w=lance m=bactrian.-.-.red.ochre',
  st_dismounted_warriors: 'h=steppehelm s=wicker.green.red w=tuglance.black',
  st_ruler_retinue:
    'h=steppehelm.gold.white+lamav.gold w=standard.blue m=horse.white.lam.gold.blue',
  st_peasants: 'h=mongolhat.brown.tan w=cudgel',
  turkic_steppe_qipchaq_raiders: 'h=kalpak.red.white w=shortbow m=pony.pinto.tack.red.blue',
  turkic_steppe_beg_armoured_archers: 'h=facemail w=hornbow m=horse.dun.felt.blue.white',
  mongolic_ordo_guard: 'h=steppehelm.gold.black+lamav.iron w=goldmace m=horse.black.lam.iron.gold',
  mongolic_arban_archers: 'h=hair w=hornbow m=pony.dun.felt.teal.red',
  mongolic_southern_infantry: 'h=redtassel s=rect.black.red.sun w=tasselspear.red',
  mongolic_lanzi_outriders: 'h=band.white w=sabre m=pony.black.tack.red.white',
  mongolic_barded_lancers: 'h=lamneck w=tuglance.red m=horse.bay.lam.iron.red',
  mongolic_southern_crossbowmen: 'h=wrapknot.black w=heavybow o=bolt',
};
