"""How each outside model becomes one of ours. Sources and rights are listed in fetch.py and public/credits.json."""
import cars
import trucks
import vans
import bus
import cabs
import riders

fleet = {**cars.fleet, **vans.fleet, **trucks.fleet, 'bus': bus.bus, **cabs.fleet, **riders.fleet}
