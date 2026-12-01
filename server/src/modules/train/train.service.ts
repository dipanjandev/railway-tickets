import { ObjectId } from "mongodb";
import { trainCollection, type ITrain } from "./train.model.ts";

const loadAllTrains = async (): Promise<ITrain[]> => {
  const cursor = trainCollection.find();
  return cursor.toArray();
};

export default {
  loadAllTrains,
};
