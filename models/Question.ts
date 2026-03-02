import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IQuestion extends Document {
    question: string;
    options: string[];
    correctAnswer: number; // index 0-3
    createdAt: Date;
}

const QuestionSchema = new Schema<IQuestion>(
    {
        question: { type: String, required: [true, 'Question text is required'], trim: true },
        options: {
            type: [String],
            required: [true, 'Options are required'],
            validate: {
                validator: (v: string[]) => Array.isArray(v) && v.length === 4 && v.every(o => o.trim() !== ''),
                message: 'Exactly 4 non-empty options are required',
            },
        },
        correctAnswer: { type: Number, required: [true, 'Correct answer index is required'], min: 0, max: 3 },
    },
    { timestamps: true }
);

const Question: Model<IQuestion> =
    mongoose.models.Question || mongoose.model<IQuestion>('Question', QuestionSchema);
export default Question;
