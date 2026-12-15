import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.isValidObjectId(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Activity data is required');
  const value = input as { userId?: unknown; teamId?: unknown; type?: unknown; minutes?: unknown };
  if (!isObjectId(value.userId) || !isObjectId(value.teamId)) {
    throw httpError(400, 'A valid userId and teamId are required');
  }
  const [user, team] = await Promise.all([User.findById(value.userId), Team.findById(value.teamId)]);
  if (!user || !team) throw httpError(404, 'User or team not found');
  if (typeof value.type !== 'string' || !value.type.trim()) throw httpError(400, 'Activity type is required');
  if (typeof value.minutes !== 'number' || !Number.isFinite(value.minutes) || value.minutes < 1) {
    throw httpError(400, 'Minutes must be a positive number');
  }
  return Activity.create({
    user: user._id,
    team: team._id,
    type: value.type.trim(),
    minutes: value.minutes,
    points: value.minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Team data is required');
  const value = input as { name?: unknown; mascot?: unknown; members?: unknown };
  if (typeof value.name !== 'string' || !value.name.trim()) throw httpError(400, 'Team name is required');
  if (typeof value.mascot !== 'string' || !value.mascot.trim()) throw httpError(400, 'Team mascot is required');
  const submittedMembers = Array.isArray(value.members) ? value.members : [];
  if (submittedMembers.some((member) => !isObjectId(member))) throw httpError(400, 'Team members must contain valid user IDs');
  const memberIds = await User.find({ _id: { $in: submittedMembers } }).distinct('_id');
  if (memberIds.length !== submittedMembers.length) throw httpError(404, 'One or more team members were not found');
  const team = await Team.create({ name: value.name.trim(), mascot: value.mascot.trim(), members: memberIds });
  if (memberIds.length) await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  return team;
}

export async function getLeaderboard() {
  const teams = await Team.find().lean();
  const activities = await Activity.find().lean();
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totals.get(team._id.toString()) ?? 0 }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User not found');
  const recent = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(1).lean();
  const recentType = recent[0]?.type?.toLowerCase();
  const goal = user.fitnessGoal.toLowerCase();
  const preferredFocus = goal === 'strength' ? 'strength' : goal === 'endurance' ? 'endurance' : goal;
  const workouts = await Workout.find().lean();
  const matching = workouts.find((workout) => {
    const focus = workout.focus.toLowerCase();
    return focus === preferredFocus || (recentType && (focus.includes(recentType) || recentType.includes(focus)));
  });
  const workout = matching ?? workouts[0];
  if (!workout) return [];
  const reason = recentType
    ? `Matches your recent ${recentType} activity and ${goal} goal`
    : `Supports your ${goal} goal`;
  return [{ ...workout, reason }];
}

export { User };
