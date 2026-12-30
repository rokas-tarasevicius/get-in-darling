"""Small synthetic checks for the cases that matter on a street with narrow shop units."""
import unittest

from evidence import identify
from match import address
from measurements import merge
from publish import reading, paint, relet
from read_signs import offset


def word(text, x0=1, x1=3):
    return dict(text=text, score=.98, box=[x0,2.8,x1,3.3])


class Signs(unittest.TestCase):
    def test_joined_front(self):
        merged = dict(a=[1,1],b=[11,1])
        self.assertEqual(offset(dict(a=[6,1],b=[11,1],length=5),merged), 5)
        self.assertIsNone(offset(dict(a=[11,1],b=[6,1],length=5),merged))
        self.assertIsNone(offset(dict(a=[6,4],b=[11,4],length=5),merged))

    def test_house_number(self):
        self.assertEqual(address('Basement, 12a Dean St.'), address('12A Dean Street, London'))
        self.assertNotEqual(address('12a Dean St.'),address('12 Dean St.'))

    def test_neighbour_and_window_sticker(self):
        boxes = [word('Example',5,7), word('OPEN'),word('COFFEE')]
        self.assertIsNone(reading('Example',dict(boxes=boxes),0,4))
        self.assertIsNone(reading('Coffee',dict(boxes=boxes),0,4))
        self.assertEqual(reading('Example',dict(boxes=boxes),4,8), boxes[0])

    def test_trading_change(self):
        unit = dict(x0=0,x1=4,name='Former Name')
        record = dict(name='Example',type='cafe',id='n1')
        ocr = dict(geometry=[[0,0],[4,0]],rank=[],date='2026-06-30',boxes=[word('Example')])
        found = lambda exact: identify({},unit,ocr,{'example':[('osm',record,exact)]})
        self.assertIsNone(found(False))
        self.assertEqual(found(True)['name'],'Example')
        ocr['date']='2023-06-30'
        self.assertIsNone(found(True))

    def test_sign_stays_in_unit(self):
        shop = dict(x0=2.8,x1=6.2)
        sign = paint(shop,'Example',[2,2.7,8,3.5],'#222222','#eeeeee','serif','bold','spot')
        self.assertLessEqual(sign['x1'],shop['x1'])
        self.assertGreaterEqual(sign['x0'],shop['x0'])
        self.assertEqual(shop['lit'],'spot')

    def test_later_inspection_after_vacancy(self):
        note = dict(name='Example', kind='restaurant', relet=dict(
            previous='Former', address='12deanstreet', fsa='1', inspected='2026-09-01'))
        unit = dict(name='Former', address=['12deanstreet'], x0=0, x1=5)
        record = dict(name='Example', id='1', address='Ground floor 12 Dean St.', inspected='2026-09-01')
        closed = dict(date='2026-06-01')
        self.assertEqual(relet(note,unit,closed,record), dict(
            name='Example', kind='restaurant', source='food', x0=0, x1=5))
        with self.assertRaises(ValueError):
            relet(note,unit,dict(date='2026-10-01'),record)
        with self.assertRaises(ValueError):
            relet(note,unit,closed,dict(record,address='12A Dean Street'))

    def test_measured_shop_does_not_inherit_a_neighbours_picture(self):
        book = dict(aliases={})
        old = dict(name='Example',x0=0,x1=6,source='photo',seen='2026-06',kind='shop',
                   fascia=dict(signs=[dict(x0=.1,x1=5.9,picture='cut')]))
        units = [dict(name='New',x0=0,x1=2,kind='shop'),dict(name='Example',x0=2,x1=6,kind='shop')]
        front = dict(length=6,houses=[dict(ground=dict(shops=units))],seen='2026-06')
        first, second = merge(front,6,[old],book,set())
        self.assertNotIn('fascia',first)
        self.assertEqual(second['fascia']['signs'][0]['picture'],'cut')
        self.assertEqual(second['fascia']['signs'][0]['x0'],2)
        hidden = merge(front,6,[],book,{'new'})
        self.assertEqual([s['name'] for s in hidden],['Example'])


if __name__=='__main__':
    unittest.main()
