// فئات الأنشطة — مولّدة من نفس قاموس استخراج القاعدة (نفس الترتيب ونفس التعبيرات)
// عشان تصنيف البنود في التطبيق يطابق تصنيف القاعدة بالحرف.
export const CATS: [string, string][] = [
    ["MOBILIZATION", "\\b(mobiliz|site establishment|preliminar|setup|set-up)\\b"],
    ["EXCAVATION", "\\b(excavat|earthwork|digging|trench)\\b"],
    ["BACKFILL", "\\b(backfill\\w*|filling|fill)\\b"],
    ["PLAIN_CONCRETE", "\\b(plain concrete|blinding|pcc|mud mat|lean concrete)\\b"],
    ["REBAR", "\\b(rebar|reinforc|steel fix|reinforcement)\\b"],
    ["FORMWORK", "\\b(form\\s?work|shutter\\w*)\\b"],
    ["CONCRETE", "\\b(concrete|casting|cast in situ|rc\\b)\\b"],
    ["FOUNDATION", "\\b(foundation|footing|raft|pile cap|pilecap|base slab)\\b"],
    ["PILES", "\\b(pile|boring|micro pile)\\b"],
    ["COLUMNS", "\\b(column|columns)\\b"],
    ["SHEAR_WALL", "\\b(shear wall|core wall|wall concrete|retaining wall)\\b"],
    ["SLAB", "\\b(slab|beam|suspended)\\b"],
    ["STAIRS", "\\b(stair|staircase)\\b"],
    ["MASONRY", "\\b(masonry|blockwork|brick|block work|partition)\\b"],
    ["WATERPROOFING", "\\b(water\\s?proof\\w*|insulat\\w*|membrane|damp\\s?proof)\\b"],
    ["PLASTER", "\\b(plaster|render|gypsum|skim)\\b"],
    ["SCREED", "\\b(screed|leveling|levelling)\\b"],
    ["TILING", "\\b(tiling|tile\\w*|ceramic|porcelain|marble|granite|flooring|interlock|cladding)\\b"],
    ["PAINT", "\\b(paint|painting|decorat|emulsion)\\b"],
    ["CEILING", "\\b(ceiling|false ceiling|suspended ceiling)\\b"],
    ["DOORS", "\\b(door|doors|joinery|wooden door|ironmongery)\\b"],
    ["WINDOWS", "\\b(window|windows|glazing|curtain wall|aluminium|aluminum|facade|fa\u00e7ade)\\b"],
    ["PLUMBING", "\\b(plumb|drainage|sanitary|sewer|water supply|pipework|piping|pipe)\\b"],
    ["HVAC", "\\b(hvac|air condition|a/c|duct|chiller|ventilation|mechanical)\\b"],
    ["ELECTRICAL", "\\b(electr|cable|conduit|wiring|lighting|switchgear|panel|earthing)\\b"],
    ["FIRE", "\\b(fire fight|fire alarm|sprinkler|fire protection)\\b"],
    ["ELEVATOR", "\\b(elevator|lift|escalator)\\b"],
    ["LANDSCAPE", "\\b(landscap|softscape|hardscape|planting|irrigation|grass)\\b"],
    ["ROADS", "\\b(road|asphalt|paving|kerb|curb|highway|bridge)\\b"],
    ["EXTERNAL", "\\b(external works|site work|fence|boundary|gate)\\b"],
    ["TESTING", "\\b(test|testing|commission|snag|handover|inspection|trial)\\b"],
    ["CLEANUP", "\\b(clean|cleaning|debris|waste removal)\\b"],
    ["MOBILIZATION_AR", "\u062a\u062c\u0647\u064a\u0632 \u0627\u0644\u0645\u0648\u0642\u0639|\u062a\u062c\u0647\u064a\u0632 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0639\u0627\u0645|\u0645\u0642\u062f\u0645|\u062a\u0623\u0645\u064a\u0646|\u0645\u0639\u062f\u0627\u062a \u0648|\u0633\u0642\u0627\u0644\u0627\u062a|\u0645\u0643\u062a\u0628 \u0645\u0648\u0642\u0639|\u0644\u0648\u062d\u0627\u062a \u0645\u0648\u0642\u0639|\u062a\u0633\u0648\u064a\u0631"],
    ["EXCAVATION_AR", "\u062d\u0641\u0631|\u062a\u0643\u0633\u064a\u0631|\u0625\u0632\u0627\u0644\u0629|\u0627\u0632\u0627\u0644\u0629|\u0647\u062f\u0645|\u062a\u0633\u0648\u064a\u0629|\u0642\u0637\u0639 \u0635\u062e\u0648\u0631|\u0646\u0632\u062d \u0645\u064a\u0627\u0647"],
    ["BACKFILL_AR", "\u0631\u062f\u0645|\u062f\u0641\u0627\u0646|\u0625\u062d\u0644\u0627\u0644|\u0627\u062d\u0644\u0627\u0644|\u0628\u0634\u062a\u0644\u0629|\u0641\u0631\u0634\u0629 \u0631\u0645\u0644"],
    ["PLAIN_CONCRETE_AR", "\u062e\u0631\u0633\u0627\u0646\u0629 \u0639\u0627\u062f\u064a\u0629|\u062e\u0631\u0633\u0627\u0646\u0629 \u0627\u0644\u0646\u0638\u0627\u0641\u0629|\u0646\u0638\u0627\u0641\u0629|\u062e\u0631\u0633\u0627\u0646\u0629 \u0628\u062f\u0648\u0646 \u062a\u0633\u0644\u064a\u062d|\u0628\u0633\u0643\u0648\u062a\u0629"],
    ["REBAR_AR", "\u062d\u062f\u064a\u062f|\u062a\u0633\u0644\u064a\u062d|\u062d\u062f\u064a\u062f \u062a\u0633\u0644\u064a\u062d|\u0634\u0628\u0643|\u0623\u0633\u064a\u0627\u062e|\u0627\u0633\u064a\u0627\u062e"],
    ["FORMWORK_AR", "\u0634\u062f\u0629|\u0634\u062f\u0627\u062a|\u0641\u0631\u0645|\u0637\u0648\u0628\u0627\u0631|\u062e\u0634\u0628 \u0645\u0633\u0644\u062d"],
    ["CONCRETE_AR", "\u062e\u0631\u0633\u0627\u0646\u0629|\u0635\u0628|\u0635\u0628\u0629|\u062e\u0631\u0633\u0627\u0646\u0629 \u0645\u0633\u0644\u062d\u0629"],
    ["FOUNDATION_AR", "\u0642\u0648\u0627\u0639\u062f|\u0644\u0628\u0634\u0629|\u0623\u0633\u0627\u0633\u0627\u062a|\u0627\u0633\u0627\u0633\u0627\u062a|\u0642\u0627\u0639\u062f\u0629|\u0623\u0633\u0627\u0633|\u0627\u0633\u0627\u0633|\u0645\u064a\u062f\u0627\u062a|\u0634\u062f\u0627\u062f\u0627\u062a"],
    ["PILES_AR", "\u062e\u0648\u0627\u0632\u064a\u0642|\u0628\u0631\u064a\u0645\u0629|\u0628\u0627\u064a\u0628\u0631|\u0628\u0627\u06cc\u0644|\u0623\u0648\u062a\u0627\u062f|\u0627\u0648\u062a\u0627\u062f"],
    ["COLUMNS_AR", "\u0623\u0639\u0645\u062f\u0629|\u0627\u0639\u0645\u062f\u0629|\u0639\u0645\u0648\u062f"],
    ["SHEAR_WALL_AR", "\u062d\u0648\u0627\u0626\u0637 \u062e\u0631\u0633\u0627\u0646\u064a\u0629|\u062d\u0648\u0627\u0626\u0637 \u0633\u0627\u0646\u062f\u0629|\u0643\u0645\u0631\u0627\u062a \u0633\u0627\u0646\u062f\u0629|\u0633\u0648\u0631 \u062e\u0631\u0633\u0627\u0646\u064a"],
    ["SLAB_AR", "\u0623\u0633\u0642\u0641|\u0627\u0633\u0642\u0641|\u0628\u0644\u0627\u0637\u0627\u062a|\u0643\u0645\u0631\u0627\u062a|\u0633\u0642\u0641|\u0643\u0645\u0631\u0629|\u0628\u064a\u062a\u0648\u0646\u0629"],
    ["STAIRS_AR", "\u0633\u0644\u0627\u0644\u0645|\u0633\u0644\u0645|\u0628\u0633\u0637\u0629"],
    ["MASONRY_AR", "\u0645\u0628\u0627\u0646\u064a|\u0637\u0648\u0628|\u062d\u0648\u0627\u0626\u0637|\u0628\u0644\u0648\u0643|\u0642\u0648\u0627\u0637\u064a\u0639|\u0628\u0646\u0627\u0621"],
    ["WATERPROOFING_AR", "\u0639\u0632\u0644|\u0639\u0632\u0644 \u0645\u0627\u0626\u064a|\u0639\u0632\u0644 \u062d\u0631\u0627\u0631\u064a|\u0628\u064a\u062a\u0648\u0645\u064a\u0646|\u0641\u0648\u0645|\u0645\u0648\u0627\u062f \u0639\u0632\u0644"],
    ["PLASTER_AR", "\u0645\u062d\u0627\u0631\u0629|\u0645\u0648\u0646\u0629|\u062c\u0628\u0633|\u0628\u0644\u0627\u0633\u062a\u0631|\u0637\u0631\u0637\u0634\u0629|\u0645\u0639\u062c\u0648\u0646"],
    ["SCREED_AR", "\u0644\u064a\u0627\u0633\u0629|\u0633\u0643\u0631\u064a\u062f|\u062a\u0633\u0648\u064a\u0629 \u0623\u0631\u0636\u064a\u0627\u062a|\u062e\u0631\u0633\u0627\u0646\u0629 \u0639\u0627\u062f\u064a\u0629 \u0644\u0644\u0623\u0631\u0636\u064a\u0627\u062a"],
    ["TILING_AR", "\u0633\u064a\u0631\u0627\u0645\u064a\u0643|\u0628\u0644\u0627\u0637|\u0631\u062e\u0627\u0645|\u062c\u0631\u0627\u0646\u064a\u062a|\u0628\u0648\u0631\u0633\u0644\u064a\u0646|\u0623\u0631\u0636\u064a\u0627\u062a|\u0627\u0631\u0636\u064a\u0627\u062a|\u0648\u0632\u0631\u0627\u062a|\u062a\u0643\u0633\u064a\u0629"],
    ["PAINT_AR", "\u062f\u0647\u0627\u0646|\u062f\u0647\u0627\u0646\u0627\u062a|\u0628\u0648\u064a\u0629|\u0645\u0639\u062c\u0648\u0646 \u0648\u062f\u0647\u0627\u0646|\u0637\u0644\u0627\u0621"],
    ["CEILING_AR", "\u0623\u0633\u0642\u0641 \u0645\u0639\u0644\u0642\u0629|\u0627\u0633\u0642\u0641 \u0645\u0639\u0644\u0642\u0629|\u062c\u0628\u0633 \u0628\u0648\u0631\u062f|\u062c\u0628\u0633\u0645\u0628\u0648\u0631\u062f|\u0623\u0633\u0642\u0641 \u062c\u0628\u0633\u064a\u0629"],
    ["DOORS_AR", "\u0623\u0628\u0648\u0627\u0628|\u0627\u0628\u0648\u0627\u0628|\u0628\u0627\u0628|\u0646\u062c\u0627\u0631\u0629|\u0623\u0644\u0645\u0648\u0646\u064a\u0648\u0645|\u0627\u0644\u0645\u0648\u0646\u064a\u0648\u0645|\u0623\u0648\u0643\u0631|\u0627\u0643\u0633\u0633\u0648\u0627\u0631"],
    ["WINDOWS_AR", "\u0634\u0628\u0627\u0628\u064a\u0643|\u0646\u0648\u0627\u0641\u0630|\u0632\u062c\u0627\u062c|\u0648\u0627\u062c\u0647\u0627\u062a|\u0643\u0644\u0627\u062f\u064a\u0646\u062c|\u0623\u0644\u0645\u0646\u064a\u0648\u0645|\u0627\u0644\u0648\u0645\u0646\u064a\u0648\u0645"],
    ["PLUMBING_AR", "\u0635\u062d\u064a|\u0633\u0628\u0627\u0643\u0629|\u0645\u0648\u0627\u0633\u064a\u0631|\u062a\u063a\u0630\u064a\u0629|\u0635\u0631\u0641|\u062e\u0644\u0627\u0637\u0627\u062a|\u0623\u0637\u0642\u0645 \u0635\u062d\u064a\u0629|\u0627\u0637\u0642\u0645 \u0635\u062d\u064a\u0629|\u0633\u062e\u0627\u0646\u0627\u062a|\u062e\u0632\u0627\u0646\u0627\u062a|\u062d\u0648\u0636|\u0642\u0627\u0639\u062f\u0629 \u062f\u0634"],
    ["HVAC_AR", "\u062a\u0643\u064a\u064a\u0641|\u062a\u0643\u064a\u064a\u0641\u0627\u062a|\u062f\u0643\u062a|\u0645\u062c\u0627\u0631\u064a \u0647\u0648\u0627\u0621|\u062a\u0647\u0648\u064a\u0629|\u0645\u064a\u0643\u0627\u0646\u064a\u0643\u0627|\u062a\u0634\u064a\u0644\u0631|\u0648\u062d\u062f\u0627\u062a \u062a\u0643\u064a\u064a\u0641"],
    ["ELECTRICAL_AR", "\u0643\u0647\u0631\u0628\u0627\u0621|\u0643\u0647\u0631\u0628\u0627\u0626\u064a|\u0643\u0627\u0628\u0644\u0627\u062a|\u0623\u0633\u0644\u0627\u0643|\u0627\u0633\u0644\u0627\u0643|\u0644\u0648\u062d\u0627\u062a|\u0625\u0646\u0627\u0631\u0629|\u0627\u0646\u0627\u0631\u0629|\u0645\u0641\u0627\u062a\u064a\u062d|\u0628\u0631\u0627\u064a\u0632|\u0645\u0648\u0627\u0633\u064a\u0631 \u0643\u0647\u0631\u0628\u0627\u0621|\u062a\u0623\u0631\u064a\u0636|\u0645\u062d\u0648\u0644\u0627\u062a|\u0645\u0648\u062a\u0648\u0631"],
    ["FIRE_AR", "\u062d\u0631\u064a\u0642|\u0625\u0637\u0641\u0627\u0621|\u0627\u0637\u0641\u0627\u0621|\u0633\u0628\u0631\u0646\u0643\u0644\u0631|\u0625\u0646\u0630\u0627\u0631 \u062d\u0631\u064a\u0642|\u0627\u0646\u0630\u0627\u0631 \u062d\u0631\u064a\u0642|\u0645\u0643\u0627\u0641\u062d\u0629"],
    ["ELEVATOR_AR", "\u0645\u0635\u0639\u062f|\u0645\u0635\u0627\u0639\u062f|\u0623\u0633\u0627\u0646\u0633\u064a\u0631|\u0627\u0633\u0627\u0646\u0633\u064a\u0631|\u0633\u0644\u0645 \u0643\u0647\u0631\u0628\u0627\u0626\u064a"],
    ["LANDSCAPE_AR", "\u062a\u0646\u0633\u064a\u0642 \u0645\u0648\u0642\u0639|\u0644\u0627\u0646\u062f\u0633\u0643\u064a\u0628|\u0632\u0631\u0627\u0639\u0629|\u0631\u064a|\u0634\u0628\u0643\u0629 \u0631\u064a|\u0646\u062c\u064a\u0644\u0629|\u0623\u0634\u062c\u0627\u0631|\u0627\u0634\u062c\u0627\u0631|\u0631\u062e\u0627\u0645 \u062e\u0627\u0631\u062c\u064a"],
    ["ROADS_AR", "\u0637\u0631\u0642|\u0623\u0633\u0641\u0644\u062a|\u0627\u0633\u0641\u0644\u062a|\u0631\u0635\u0641|\u0628\u0631\u062f\u0648\u0631\u0627\u062a|\u0623\u0631\u0635\u0641\u0629|\u0627\u0631\u0635\u0641\u0629|\u0643\u0648\u0628\u0631\u064a|\u062c\u0633\u0631|\u062a\u062e\u0637\u064a\u0637 \u0637\u0631\u0642"],
    ["EXTERNAL_AR", "\u0623\u0639\u0645\u0627\u0644 \u062e\u0627\u0631\u062c\u064a\u0629|\u0627\u0639\u0645\u0627\u0644 \u062e\u0627\u0631\u062c\u064a\u0629|\u0633\u0648\u0631|\u0623\u0633\u0648\u0627\u0631|\u0627\u0633\u0648\u0627\u0631|\u0628\u0648\u0627\u0628\u0629|\u0628\u0648\u0627\u0628\u0627\u062a|\u0633\u0648\u0631 \u062e\u0627\u0631\u062c\u064a|\u0647\u0627\u0631\u062f\u0633\u0643\u064a\u0628"],
    ["TESTING_AR", "\u0627\u062e\u062a\u0628\u0627\u0631|\u0627\u062e\u062a\u0628\u0627\u0631\u0627\u062a|\u062a\u0634\u063a\u064a\u0644 \u062a\u062c\u0631\u064a\u0628\u064a|\u062a\u062c\u0627\u0631\u0628|\u062a\u0633\u0644\u064a\u0645|\u0627\u0633\u062a\u0644\u0627\u0645|\u0641\u062d\u0635|\u0636\u063a\u0637|\u062a\u0639\u0642\u064a\u0645|\u062a\u0634\u063a\u064a\u0644"],
    ["CLEANUP_AR", "\u062a\u0646\u0638\u064a\u0641|\u0646\u0638\u0627\u0641\u0629 \u0627\u0644\u0645\u0648\u0642\u0639|\u0645\u062e\u0644\u0641\u0627\u062a|\u062a\u0633\u0644\u064a\u0645 \u0627\u0644\u0645\u0648\u0642\u0639|\u062a\u0633\u0644\u064a\u0645 \u0646\u0647\u0627\u0626\u064a"],
    ["DEWATERING_AR2", "\u0646\u0632\u062d \u0627\u0644\u0645\u064a\u0627\u0647|\u0646\u0632\u062d"],
    ["SURVEY_AR2", "\u0627\u0644\u0631\u0641\u0639 \u0627\u0644\u0645\u0633\u0627\u062d\u064a|\u0645\u0633\u0627\u062d\u064a|\u0645\u0633\u0627\u062d\u0629"],
    ["SCREED_AR2", "\u062f\u0643\u0629 \u0623\u0631\u0636\u064a\u0629|\u062f\u0643\u0629"],
    ["ROOFING_AR2", "\u0635\u0627\u062c \u0645\u0636\u0644\u0639|\u0633\u0627\u0646\u062f\u0648\u062a\u0634 \u0628\u0627\u0646\u0644|\u0627\u0644\u0635\u0627\u062c \u0627\u0644\u0645\u062c\u0644\u0641\u0646|\u0627\u0644\u0642\u0631\u0645\u064a\u062f|\u062a\u063a\u0637\u064a\u0629 \u0627\u0644\u0645\u0638\u0644\u0629|\u0645\u0638\u0644\u0629"],
    ["PAINT_AR2", "\u0644\u0627\u0643\u064a\u0647|\u0648\u0631\u0642 \u062d\u0627\u0626\u0637"],
    ["STEEL_AR2", "\u0627\u0633\u062a\u0627\u0646\u0644\u0633|\u0623\u0639\u0645\u0627\u0644 \u0645\u0639\u062f\u0646\u064a\u0629|\u0627\u0639\u0645\u0627\u0644 \u0645\u0639\u062f\u0646\u064a\u0629|\u0647\u064a\u0643\u0644 \u0645\u0639\u062f\u0646\u064a|\u0627\u0644\u0631\u0643\u0627\u0626\u0632|\u062d\u062f\u064a\u062f \u0645\u0634\u063a\u0648\u0644"],
    ["DOORS_AR2", "\u0645\u0637\u0627\u0628\u062e \u0623\u0644\u0648\u0645\u0646\u064a\u0648\u0645|\u0645\u0637\u0627\u0628\u062e"],
    ["TANKS_AR2", "\u062e\u0632\u0627\u0646 \u0645\u064a\u0627\u0647|\u062e\u0632\u0627\u0646 \u0639\u0644\u0648\u064a|\u062e\u0632\u0627\u0646 \u0648\u0642\u0648\u062f|\u062e\u0632\u0627\u0646"],
    ["EQUIPMENT_AR2", "\u0645\u0636\u062e\u0629 \u0645\u064a\u0627\u0647|\u0645\u0636\u062e\u0629 \u0648\u0642\u0648\u062f|\u0645\u0636\u062e\u0627\u062a|\u0634\u0641\u0627\u0637\u0627\u062a|\u0645\u0648\u0632\u0639 CNG|\u0645\u0648\u0632\u0639"],
    ["PLUMBING_AR2", "\u0645\u062d\u0627\u0628\u0633"],
    ["CHAMBERS_AR2", "\u063a\u0631\u0641\u0629 \u062a\u0641\u062a\u064a\u0634|\u063a\u0631\u0641\u0629 \u0627\u0644\u0645\u0636\u062e\u0627\u062a|\u063a\u0631\u0641 \u062a\u0641\u062a\u064a\u0634"],
    ["ELECTRICAL_AR2", "\u0645\u0627\u0646\u0639 \u0635\u0648\u0627\u0639\u0642|\u0644\u0648\u062d\u0629 \u062a\u062d\u0643\u0645|\u0635\u0648\u0627\u0639\u0642"],
    ["LOW_CURRENT_AR2", "\u0643\u0627\u0645\u064a\u0631\u0627\u062a \u0645\u0631\u0627\u0642\u0628\u0629|\u0646\u0638\u0627\u0645 BMS|BMS|\u0643\u0627\u0645\u064a\u0631\u0627\u062a"],
    ["FIRE_AR2", "\u0643\u0648\u0627\u0634\u0641 \u062f\u062e\u0627\u0646|\u0643\u0648\u0627\u0634\u0641"],
    ["ROADS_AR2", "\u0637\u0628\u0642\u0629 \u0631\u0627\u0628\u0637\u0629|\u0627\u0644\u0637\u0628\u0642\u0629 \u0627\u0644\u0644\u0627\u0635\u0642\u0629|\u0627\u0644\u0637\u0628\u0642\u0629 \u0627\u0644\u0633\u0637\u062d\u064a\u0629|\u0646\u064a\u0648\u062c\u064a\u0631\u0633\u064a|\u062d\u0648\u0627\u062c\u0632|\u0627\u0644\u0645\u0637\u0628\u0627\u062a|\u0627\u0644\u0639\u062f\u0627\u064a\u0627\u062a|\u0628\u0631\u062f\u0648\u0631\u0629|\u0631\u0635\u064a\u0641"],
    ["CONCRETE_AR2", "\u0641\u0648\u0627\u0635\u0644 \u062a\u0645\u062f\u062f"],
    ["REPAIR_AR2", "\u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u062a\u0631\u0645\u064a\u0645|\u062a\u0631\u0645\u064a\u0645|\u062d\u0642\u0646 \u0634\u0631\u0648\u062e|\u062d\u0642\u0646"],
    ["EXTERNAL_AR2", "\u0627\u0644\u0643\u0631\u0627\u0646\u064a\u0634 \u0627\u0644\u062e\u0627\u0631\u062c\u064a\u0629|\u0631\u0635\u064a\u0641 \u062d\u0648\u0644 \u0627\u0644\u0645\u0628\u0646\u0649"],
    ["PLASTER_AR2", "\u0628\u0624\u062c|\u0628\u064a\u0627\u0636|\u0627\u0644\u0634\u062e\u0634\u064a\u062e\u0629|\u062a\u0634\u0637\u064a\u0628 \u063a\u0631\u0641\u0629 \u0627\u0644\u0633\u0637\u062d"],
    ["SUBMITTALS_AR2", "\u0627\u0644\u0631\u0633\u0648\u0645\u0627\u062a \u0627\u0644\u062a\u0646\u0641\u064a\u0630\u064a\u0629|\u0639\u064a\u0646\u0627\u062a \u0627\u0644\u0645\u0648\u0627\u062f|\u062e\u0637\u0627\u0628 \u0642\u0628\u0648\u0644|\u0639\u0642\u062f \u0627\u0644\u0645\u0642\u0627\u0648\u0644\u0629|\u0627\u0639\u062a\u0645\u0627\u062f"],
    ["CLOSEOUT_AR2", "\u0623\u0647\u062f\u0627\u0641 \u0645\u0631\u062d\u0644\u064a\u0629|\u0645\u0631\u062d\u0644\u0629 \u0627\u0644\u062a\u062c\u0647\u064a\u0632\u0627\u062a|\u0625\u062e\u0644\u0627\u0621 \u0627\u0644\u0645\u0648\u0642\u0639"],
    ["LANDSCAPE_AR2", "\u062a\u0646\u0633\u064a\u0642 \u0627\u0644\u0645\u0648\u0642\u0639"],
    ["MOBILIZATION_AR2", "\u0645\u0643\u0627\u062a\u0628 \u0645\u0624\u0642\u062a\u0629"],
    // مصطلحات مصرية من مقايسة محطة تموين حقيقية (كارجاس) — كلمات مفردة كانت ناقصة
    ["ELECTRICAL_AR2", "كشاف|لمبه|ليد|مفتاح|قاطع|لوحة توزيع|لوحه توزيع|كونتاكتور|سلك"],
    ["FIRE_AR2", "جرس|فلاشر|سرينه|كاسر زجاج|طفايه|طفايات|خرطوم حريق|كابينة حريق"],
    ["PLUMBING_AR2", "مرآه|مرايا|سيفون|جاليتراب|صندوق طرد|ماسوره|محبس|محابس|خلاط|حوض|شبكة المياه|شبكات المياه|نظم وشبكات المياه|طلمبة|طلمبات"],
    ["CHAMBERS_AR2", "غرفة تفتيش|غرف تفتيش|غرفه تفتيش"],
    ["LOW_CURRENT_AR2", "كاميرا|كاميرات|مراقبه|انذار"],
    ["WINDOWS_AR2", "شباك|نافذه|زجاج سيكوريت|كلادينج"]
];
// مطابقة الفئات: تطبيع عربي + حدود كلمات عربية + أطول كلمة مطابقة هي اللي بتحكم.
// ليه: العربي مفيهوش \b في جافاسكريبت، فالمطابقة الحرفية القديمة كانت بتلقط «ري» جوه «بلورية»
// و«شبك» جوه «شبكة»، وده كان بيصنّف بنود غلط بدل ما يسيبها غير مصنفة.
const AR_RX = /[\u0600-\u06FF]/;
const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g;
export function normAr(s: string): string {
    return (s || '')
        .replace(TASHKEEL, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/ة/g, 'ه')
        .toLowerCase();
}
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Kw = { cat: string; rx: RegExp; len: number; order: number };
const KWS: Kw[] = [];
CATS.forEach(([k, pat], order) => {
    const cat = k.replace(/_AR2$/, '').replace(/_AR$/, '');
    const body = pat.replace(/^\\b\(/, '').replace(/\)\\b$/, '');
    for (const raw of body.split('|')) {
        const w = raw.trim();
        if (!w) continue;
        const isAr = AR_RX.test(w);
        const nw = isAr ? normAr(w) : w.toLowerCase();
        if (!nw) continue;
        const rx = isAr
            ? new RegExp('(?:^|[^\u0621-\u064A])(?:ال)?' + esc(nw) + '(?:ات|ين|ون)?(?=$|[^\u0621-\u064A])')
            : new RegExp('\\b' + esc(nw) + '\\b');
        KWS.push({ cat, rx, len: nw.length, order });
    }
});

// قاموس مصطلحات البناء المصرية (عربي/إنجليزي) — بيوسّع كلمات كل فئة بنفس الحدود والتطبيع
import TERMS from './data/terms-ar-en.json';
{
    const dict = TERMS as unknown as { terms: { cat: string; ar: string[]; en: string[] }[] };
    dict.terms.forEach((t, ti) => {
        [...t.ar, ...t.en].forEach((w, wi) => {
            const isAr = AR_RX.test(w);
            const nw = isAr ? normAr(w) : w.toLowerCase();
            if (!nw) return;
            const rx = isAr
                ? new RegExp('(?:^|[^\u0621-\u064A])(?:ال)?' + esc(nw) + '(?:ات|ين|ون)?(?=$|[^\u0621-\u064A])')
                : new RegExp('\\b' + esc(nw) + '\\b');
            KWS.push({ cat: t.cat, rx, len: nw.length, order: 1000 + ti * 100 + wi });
        });
    });
}

/** فئة النشاط من نص البند — أطول كلمة مطابقة بتغلب، ولو مفيش مطابقة بترجع null (غير مصنف) */
// الأسبق في النص بيغلب: البند بيفتتح باسم النشاط («توريد وتركيب سيفون…») وبعدين بيفصّل الخامات
// («…غطاء أستانلس»)، فالمادة اللي بتيجي في الآخر مش المفروض تسرق التصنيف. التعادل → الأطول.
/** بنود إدارية/تجارية مش أنشطة تنفيذ: خطاب ترسية، أمر شراء، دفعة مقدمة، تاريخ بدء، مراجعة، تسليم مشروع */
// قاعدة عامة: بنود إدارية/تعاقدية/تراخيص/تأمينات/اجتماعات/نقل ملكية — مش أنشطة تنفيذ، فبتفضل غير مصنفة.
// بنطبّع كل كلمة بنفس normAr (همزات→ا، ة→ه، ى/ئ→ي، بدون تشكيل) عشان تطابق النص المطبّع.
const ADMIN_AR = [
    // تعاقد وإدارة
    'خطاب ترسية', 'أمر شراء', 'دفعة مقدمة', 'دفعات مقدمة', 'تاريخ البدء', 'مراجعة داخلية', 'تسليم المشروع',
    'ملحق عقد', 'عقد المقاولة', 'توقيع العقد', 'مستخلص', 'مستخلصات', 'فاتورة', 'مخالصة', 'محضر', 'محاضر',
    'اجتماع', 'اجتماعات', 'تنسيق مع الاستشاري', 'زيارة الموقع', 'مراسلات', 'مكاتبات', 'مراسلة',
    // تراخيص وجهات
    'رخصة', 'ترخيص', 'تراخيص', 'تصريح', 'تصاريح', 'جهة إدارية', 'سجل تجاري', 'بطاقة ضريبية', 'ضرائب', 'ضريبة',
    // تأمينات وضمانات
    'تأمينات', 'تأمين اجتماعي', 'خطاب ضمان', 'ضمان ابتدائي', 'ضمان نهائي', 'كفالة', 'تأمين ابتدائي', 'تأمين نهائي',
    'بوليصة تأمين', 'بوليصة',
    // ملكية وأصول
    'نقل ملكية', 'ملكية المعدات', 'إهلاك', 'جرد الأصول',
    // مالية
    'غرامة', 'غرامات', 'تعويضات', 'مطالبة', 'مطالبات', 'تسوية مالية', 'اعتماد مستخلص',
];
const ADMIN_EN = '\\b(letter of acceptance|letter of award|purchase order|advance pay\\w*|commencement|contract signature|internal audit|audit\\b|handing over|hand over|project start|start project|finish construction|start construction|social insurance|building permit|permit\\w*|licen[cs]e\\w*|coordination meeting|meeting\\w*|ownership transfer|tax\\w*|invoice\\w*|payment certificate|retention|performance bond|bank guarantee|claim\\w*|variation order)\\b';
const ADMIN_RX = new RegExp(
    ADMIN_EN + '|' + ADMIN_AR.map((w) => normAr(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
);

/** بند إداري/تعاقدي/تراخيص/تأمينات/اجتماعات/نقل ملكية؟ (بيتفلتر قبل أي تصنيف) */
export const isAdminName = (name: string) => ADMIN_RX.test(normAr((name || '').slice(0, 220)));

export function activityCategory(name: string): string | null {
    const n = normAr((name || '').slice(0, 220));
    if (ADMIN_RX.test(n)) return null;
    let best: { cat: string; pos: number; len: number } | null = null;
    for (const kw of KWS) {
        const m = kw.rx.exec(n);
        if (!m) continue;
        if (!best || m.index < best.pos || (m.index === best.pos && kw.len > best.len)) best = { cat: kw.cat, pos: m.index, len: kw.len };
    }
    return best ? best.cat : null;
}

// أشكال إنجليزية إضافية (الجمع/الجروند): الباني بيحوّل كل بديل لكلمة حرفية بحدود كلمات،
// فـ«backfill» مش بتلقط «backfilling» و«tile» مش بتلقط «tiles» — بنضيف الأشكال هنا صريحة.
{
    const EXTRA: [string, string][] = [
        ['BACKFILL', 'backfilling'], ['FORMWORK', 'form work'], ['TILING', 'tiles'],
        ['WATERPROOFING', 'water proofing'], ['FOUNDATION', 'footings'], ['ELECTRICAL', 'conduits'],
        ['SUBMITTALS', 'drawings'], ['COLUMNS', 'pedestals'], ['SHEAR_WALL', 'retaining walls'],
    ];
    EXTRA.forEach(([cat, w], i) => {
        KWS.push({ cat, rx: new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), len: w.length, order: 2000 + i });
    });
}
