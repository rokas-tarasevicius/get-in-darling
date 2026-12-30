"""Street versions of the shop symbols. Each returns its natural view box and path artwork."""
def emblem(ident, text, ink):
    white = '#ffffff'
    if ident in ('marksspencer','mssimplyfood'):
        mark = ('<path fill="none" stroke="'+ink+'" stroke-width="12" d="M8 151V7h4l62 104L136 7h4v144'
                'M290 149l-89-93C168 18 221 -13 236 19c14 27-19 43-45 60-52 35 6 103 53 49l39-47'
                'M398 26C355-19 282 20 316 60c18 20 65 17 78 46 17 42-55 64-92 20"/>')
        if ident=='mssimplyfood':
            return 1152,165,mark+text('SIMPLY FOOD','geometric',ink,451,116,113,32,695)
        return 405,165,mark
    if ident == 'marriott':
        return 360,300, ('<path fill="#9b2035" d="M34 203l60-123L57 1h52l98 202h-54l-32-69-26 57q-21 32-61 12z'
                         'M133 1h52l97 202h-52Z"/>'
                         +text('MARRIOTT','geometric','#211e1d',1,289,69,111,358))
    if ident == 'hm':
        return 340,226, ('<g fill="#cc142d"><path d="M14 212l30-83-35 9-5-24 50-16 27-69q5-12 32-16l-26 76 40-12 23-61q6-12 34-14l-24 67 12-4 4 20-25 10-43 126-23-4 32-112-41 13-37 102Z"/>'
            '<path d="M171 197l55-157q4-12 33-23l-11 112 68-123q8-7 23-6l-28 204-28-6 14-118-58 123-20-3 4-83-36 93Z"/></g>'
            +text('&','humanist','#cc142d',127,203,77,0,53))
    if ident == 'maccosmetics':
        return 575,85, ('<path stroke="'+ink+'" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round" d="'
            'M7 70V8l78 36 79-36v63M169 71L293 8l124 63M228 44h139M566 9H432a31 31 0 0 0 0 62h134"/>'
            '<g fill="'+ink+'"><ellipse cx="198" cy="28" rx="10" ry="6"/><ellipse cx="381" cy="28" rx="10" ry="6"/></g>')
    if ident == 'tagheuer':
        return 352,316, ('<path fill="#fff" d="M0 0H352V218L176 316 0 218Z"/>'
            '<path fill="#008367" d="M10 10h332v103H10Z"/><path fill="#c9152d" d="M10 123h332v90l-166 92-166-92Z"/>'
            +text('TAG','grotesque',white,21,101,117,-28,307)
            +text('HEUER','grotesque',white,19,219,109,-30,314))
    if ident == 'omega':
        return 414,220, ('<path fill="'+ink+'" d="M142 140v-26l12 8h29c-84-40-50-121 24-121s108 81 24 121h29l12-8v26h-57v-13c64-40 54-112-8-112s-72 72-8 112v13Z"/>'
            +text('OMEGA','geometric',ink,0,211,79,26,414))
    if ident == 'odeon':
        # Square cut-offs at the corners of the cinema lettering.
        o = 'M0 20L20 0H82L102 20V152L82 172H20L0 152ZM32 27V145H70V27Z'
        return 627,172, ('<g fill="'+ink+'" fill-rule="evenodd"><path d="'+o+'"/><path transform="translate(384)" d="'+o+'"/>'
            '<path d="M128 0h77l25 26v120l-25 26h-77ZM160 27v118h37V27Z'
            'M256 0h102v27h-70v45h58v27h-58v46h70v27H256Z'
            'M512 172V0h33l50 104V0h32v172h-33L544 69v103Z"/></g>')
    if ident == 'pizzahut':
        return 373,322, ('<path fill="#fff" d="M0 113l76-40 17-59 20-4 11 39L186 0l72 45 20 30 95 38Z"/>'
            +text('Pizza','garamond',white,20,214,144,-43,334)
            +text('Hut','garamond',white,64,316,154,-44,246))
    if ident == 'uniqlo':
        return 426,200, ('<path fill="#ed1c24" d="M0 0h200v200H0zM226 0h200v200H226z"/>'
            '<path fill="white" d="M22 36h58v39h12v12H18V75h48V48H22zM118 35h59v12h-59zM112 73h71v13h-71z'
            'M42 111h13l-5 11h37v13l-31 48H39l33-49H42l-14 20H11zM112 111h69v69h-69zM125 124v43h43v-43z" fill-rule="evenodd"/>'
            +text('UNI','grotesque',white,248,88,95,66,156)+text('QLO','grotesque',white,248,168,95,58,156))
    if ident == 'coopfood':
        # The rounded corners are flatter than circular arcs. The lower right descender
        # projects below both bowls.
        loop = 'M0 53Q0 0 54 0T108 53Q108 106 54 106T0 53ZM33 53Q33 76 54 76T75 53Q75 30 54 30T33 53Z'
        return 225,247, ('<g fill="#fff" fill-rule="evenodd"><path transform="translate(117)" d="'+loop+'"/>'
            '<path transform="translate(0 115)" d="'+loop+'"/>'
            '<path d="M107 42H74Q73 30 54 30 33 30 33 53T54 76Q73 76 74 64H107Q106 106 54 106 0 106 0 53T54 0Q106 0 107 42Z'
            'M117 245v-75Q117 115 171 115T225 168Q225 221 171 221h-5l-11-30h16Q192 191 192 168T171 145Q150 145 150 168v77Z"/></g>')
    if ident == 'santander':
        return 609,122, ('<g fill="'+ink+'"><path d="M94 60c18 4 26 11 26 23 0 17-28 31-60 31S0 100 0 83c0-12 10-20 29-25 0 17 12 29 22 36-3-7-7-17-3-26 2-7 12-19 13-22 1 14 12 27 13 39 16-15 21-22 20-25Z"/>'
            '<path d="M40 72c-22-23 13-36 8-60 4 8 18 24 15 35-2 10-14 18-12 40Zm27 0C47 46 79 24 70 0c11 18 26 31 19 49L72 79Z"/></g>'
            +text('Santander','humanist',ink,132,100,108,-25,473))
    if ident == 'natwest':
        return 622,150, ('<g fill="#ed1b2f"><path d="M56 0h48l25 43-25 42-24-42H31Z'
            'M25 62h49l-25 43 25 43H25L0 105ZM62 105h49l24-43 25 43-25 43H87Z"/></g>'
            +text('NatWest','humanist',white,184,115,123,-25,436))
    if ident == 'nike':
        return 530,196, '<path fill="'+ink+'" d="M529 2L118 180C42 213-59 190 42 39L78 0C28 105 65 136 156 109Z"/>'
    if ident == 'subway':
        return 696,120, ('<path fill="#ffca08" d="M0 90l35-30v19h41V64L45 57Q24 53 24 28Q24 4 55 4h48v27H59v8l32 7q20 4 20 28v6q0 25-27 25H35v15z"/>'
            +text('UB','grotesque','#ffca08',115,104,134,-40,198)
            +text('WA','grotesque',white,321,104,134,-40,241)
            +'<path fill="#fff" d="M549 4h37l19 34 19-34h37L622 63v15h39V60l35 30-35 30v-15h-46q-25 0-25-24V63Z"/>')
    if ident == 'argos':
        return 476,203, ('<g transform="translate(34 0) skewX(-12)">'+text('Argos','grotesque',ink,4,109,140,-34,429)
            +'</g><path fill="'+ink+'" d="M0 138Q222 213 476 139Q274 267 0 138Z"/>')
    if ident == 'levis':
        return 430,190, ('<path fill="#c41230" d="M0 0h430l-26 185Q301 144 215 188Q127 145 26 185Z"/>'
            +text('Levi’s','grotesque',white,39,129,128,-40,352))
    if ident == 'sweatybetty':
        return 208,208, ('<g fill="#ef4436"><circle cx="50" cy="50" r="49"/><circle cx="50" cy="158" r="49"/>'
            '<path d="M110 2h43a49 49 0 0 1 0 98h-43zM110 108h43a49 49 0 0 1 0 98h-43z"/></g>')
    if ident == 'shakeshack':
        return 795,132, (text('SHAKE','geometric',ink,0,96,90,15,305)
            +'<path stroke="#78aa42" stroke-width="8" stroke-linejoin="round" fill="none" d="M327 46C327-7 468-7 468 46Z'
            'M328 68q17-15 35 0t35 0t35 0t35 0M327 88h141q0 36-26 36h-89q-26 0-26-36Z"/>'
            +text('SHACK','geometric',ink,488,96,90,15,305))
    if ident == 'o2':
        return 225,195, ('<ellipse cx="84" cy="82" rx="69" ry="67" stroke="'+ink+'" fill="none" stroke-width="27"/>'
                +text('2','humanist',ink,160,193,108,0,60))
    if ident == 'thenorthface':
        return 365,192, (text('THE','grotesque',ink,85,46,60,0,112)+text('NORTH','grotesque',ink,0,114,76,-12,197)
            +text('FACE','grotesque',ink,45,182,76,-12,152)
            +'<path fill="'+ink+'" d="M205 4a156 156 0 0 1 156 156v22h-46v-22A110 110 0 0 0 205 50Z'
            'M205 58a102 102 0 0 1 102 102v22h-46v-22a56 56 0 0 0-56-56Z'
            'M205 112a48 48 0 0 1 48 48v22h-48Z"/>')
    if ident == 'betfred':
        return 560,104, ('<path fill="#c91334" d="M0 0h243l-21 104H0z"/><path fill="#073968" d="M243 0h317v104H222z"/>'
            +'<g transform="translate(34) skewX(-12)">'+text('BETFRED','grotesque',white,0,86,96,-18,518)+'</g>')
    if ident == 'wagamama':
        return 567,128, ('<path fill="#ed1d29" d="M526 0l10 28h30l-24 18 9 29-25-18-25 18 9-29-24-18h30Z"/>'
            +text('wagamama','grotesque',ink,2,98,95,-48,495))
    if ident == 'ladbrokes':
        return 563,108, '<g transform="translate(20) skewX(-12)">'+text('Ladbrokes','grotesque',ink,6,93,109,-23,536)+'</g>'
    if ident == 'zara':
        return 425,151, text('ZARA','didone',ink,0,147,207,-145,425)
    if ident in ('waitrose','littlewaitrose'):
        label = 'little WAITROSE' if ident=='littlewaitrose' else 'WAITROSE'
        return 620,144, (text(label,'geometric',ink,0,77,100,124,620)
                         +text('& PARTNERS','geometric',ink,79,140,53,124,462))
    if ident == 'williamhill':
        return 594,140, (text('William','brush','#edd28a',2,106,132,-12,353)
                         +text('HILL','grotesque',white,357,106,113,-20,232)
                         +'<path fill="#edd28a" d="M15 118h575v5H15Z"/>')
    if ident == 'paul':
        return 310,310, ('<rect x="5" y="5" width="300" height="300" fill="#181816" stroke="#ccb989" stroke-width="6"/>'
                         +text('PAUL','didone','#f8f0dc',21,168,107,10,268)
                         +text('MAISON DE QUALITÉ','garamond','#f8f0dc',66,202,18,45,178)
                         +text('FONDÉE EN 1889','garamond','#f8f0dc',84,224,15,45,142))
    if ident == 'blacksheepcoffee':
        return 645,119, (text('BLACK SHEEP','gothic',white,0,109,145,7,444)
                         +text('COFFEE','gothic',white,454,109,145,7,190))
    if ident == 'costa':
        return 648,111, text('COSTA COFFEE','grotesque',white,3,96,117,-15,642)
    if ident == 'starbucks':
        return 682,96, text('STARBUCKS','grotesque',white,2,87,107,43,678)
    if ident == 'next':
        return 532,126, text('NEXT','geometric',ink,3,119,156,60,526)
    if ident == 'chanel':
        return 558,114, text('CHANEL','grotesque',ink,3,103,121,78,552)
