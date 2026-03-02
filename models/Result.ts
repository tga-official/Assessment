import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IAnswer {
    questionId: string;
    selectedOption: number; // -1 = unanswered
    isCorrect: boolean;
}

export interface IResult extends Document {
    studentId: mongoose.Types.ObjectId;
    studentName: string;
    answers: IAnswer[];
    totalQuestions: number;
    correctAnswers: number;
    wrongAnswers: number;
    score: number; // percentage
    timeTaken: number; // seconds
    submittedAt: Date;
}

const AnswerSchema = new Schema<IAnswer>(
    {
        questionId: { type: String, required: true },
        selectedOption: { type: Number, required: true, default: -1 },
        isCorrect: { type: Boolean, required: true },
    },
    { _id: false }
);

const ResultSchema = new Schema<IResult>(
    {
        studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
        studentName: { type: String, required: true },
        answers: [AnswerSchema],
        totalQuestions: { type: Number, required: true },
        correctAnswers: { type: Number, required: true },
        wrongAnswers: { type: Number, required: true },
        score: { type: Number, required: true },
        timeTaken: { type: Number, default: 0 },
        submittedAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

const Result: Model<IResult> =
    mongoose.models.Result || mongoose.model<IResult>('Result', ResultSchema);
export default Result;
