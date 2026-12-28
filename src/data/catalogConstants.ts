import type { UserPublicProfile } from '../types/repair.ts';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_workshop_redesign_1798324309227.jpg';
export const LEGACY_HERO_IMAGE_PATH = '/src/assets/images/hero_garage_bay_1797358223020.webp';
export const DIAGNOSTICS_IMAGE_PATH = '/src/assets/images/diagnostics_bay_1798324310215.jpg';
export const MAINTENANCE_IMAGE_PATH = '/src/assets/images/maintenance_service_1798324311533.jpg';
export const BRAKE_GUIDE_IMAGE_PATH = '/src/assets/images/brake_repair_guide_1798324320826.jpg';
export const LEGACY_SEED_AUTHOR_ID = 'seed_master_arthur';
export const ADMIN_DIYER_BIO =
  'DIYer with over 10 years experience working on multiple different types of cars, especially Audis.';
export const ADMIN_DIYER_CERT = '10+ Years DIY Experience (Audi & Multi-Make)';

export const MAIN_VEHICLE_ID = 'veh_2011_audi_a4';
export const EVERYDAY_STARTER_SENTINEL_VEHICLE_ID = 'veh_starter_2017_ford_explorer';
export const PRIMARY_STARTER_HELP_QUESTION_ID = 'hq_audi_a4_p0556';

export const ADMIN_AUTHOR_PROFILE: UserPublicProfile = {
  uid: 'admin_diyer_kevin',
  username: 'Admin',
  photoUrl: '',
  bio: ADMIN_DIYER_BIO,
  accountType: 'DIYer',
  certification: ADMIN_DIYER_CERT,
  reputationScore: 0,
  guidesCount: 2,
  isVerifiedMechanic: false,
  isSuspended: false,
  joinedAt: '2025-03-14T10:00:00.000Z',
  updatedAt: '2026-12-16T10:00:00.000Z',
};

export const REMOVED_STARTER_VEHICLE_IDS = [
  'veh_2018_honda_civic',
  'veh_2017_toyota_camry',
  'veh_2019_ford_f150',
  'veh_2016_subaru_outback',
  'veh_2015_bmw_328i',
] as const;

export const REMOVED_STARTER_PROBLEM_IDS = [
  'prob_civic_clock_spring',
  'prob_civic_ac_condenser',
  'prob_civic_oil_dilution',
  'prob_civic_rear_caliper',
  'prob_civic_cvt_shudder',
  'prob_camry_thermostat',
  'prob_camry_torque_converter',
  'prob_camry_strut_mount',
  'prob_camry_blower_motor',
  'prob_f150_belt_tensioner',
  'prob_f150_cam_phasers',
  'prob_f150_10r80_shift',
  'prob_f150_tailgate_latch',
  'prob_f150_iwe_vacuum',
  'prob_outback_rear_bearing',
  'prob_outback_valve_body',
  'prob_outback_parasitic_drain',
  'prob_outback_brake_switch',
  'prob_bmw_timing_chain',
  'prob_bmw_oil_filter_gasket',
  'prob_bmw_coolant_return',
  'prob_bmw_thrust_arm',
] as const;

export const REMOVED_STARTER_GUIDE_IDS = [
  'guide_civic_clock_spring_1',
  'guide_civic_brake_pins_1',
  'guide_camry_thermostat_1',
  'guide_f150_tensioner_1',
] as const;

export const REMOVED_STARTER_HELP_QUESTION_IDS = [
  'hq_f150_iwe_grind',
] as const;
