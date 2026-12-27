import { City } from './geometry'
import { constructRoads } from './roads'
import { constructCentral } from './central'
import { constructSports } from './sports'
import { constructHospitality } from './hospitality'
import { constructLeisure } from './leisure'
import { constructMarina } from './marina'
import { constructEntertainment } from './entertainment'
import { constructTalent } from './talent'
import { constructMedia } from './media'
import { Metro } from './metro'
import { streetscape } from './streetscape'
import { Population, Traffic } from '../sim/population'
import { VehicleFleet } from '../sim/vehicles'

export function constructWorld() {
  const city = new City()
  constructRoads(city)
  const central = constructCentral(city)
  const sports = constructSports(city)
  const hotel = constructHospitality(city)
  const park = constructLeisure(city)
  constructMarina(city)
  constructTalent(city)
  constructEntertainment(city)
  constructMedia(city)
  const metro = new Metro(city)
  streetscape(city)
  city.bake()
  const crowd = new Population(city)
  const traffic = new Traffic(city)
  const vehicles = new VehicleFleet(city)
  function animate(t: number, dt: number) {
    central(t); hotel(t); park(t); sports.update(dt, t)
  }
  return { city, metro, crowd, traffic, vehicles, sports, animate }
}

export type World = ReturnType<typeof constructWorld>