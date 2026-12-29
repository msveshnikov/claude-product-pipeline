import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const User = model(
    'User',
    new Schema(
        {
            email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
            name: { type: String, trim: true, maxlength: 80, default: '' },
            passwordHash: String,
            emailVerified: { type: Boolean, default: false },
            verifyHash: String,
            resetHash: String,
            resetUntil: Date,
            // Part of every session token: raising it signs the account out everywhere.
            tokenVersion: { type: Number, default: 0 },
            language: { type: String, default: 'en' },
            trialEndsAt: Date,
            usage: { day: String, count: { type: Number, default: 0 } },
            stripe: { customer: String, subscription: String, status: String },
            play: { token: { type: String, index: { unique: true, sparse: true } }, until: Date },
            lastSeenAt: Date
        },
        { timestamps: true }
    )
);

// THE DOMAIN. "Item" is the sample: replace it with what the product is about (see AGENTS.md).
export const Item = model(
    'Item',
    new Schema(
        {
            userId: { type: Schema.Types.ObjectId, required: true, index: true },
            title: { type: String, required: true, trim: true, maxlength: 200 },
            note: { type: String, trim: true, maxlength: 5000, default: '' },
            emoji: { type: String, maxlength: 16, default: '✨' },
            tags: { type: [{ type: String, trim: true, maxlength: 30 }], validate: (list) => list.length <= 10 },
            done: { type: Boolean, default: false }
        },
        { timestamps: true }
    )
);

export const Feedback = model(
    'Feedback',
    new Schema(
        { userId: Schema.Types.ObjectId, message: { type: String, required: true, trim: true, maxlength: 5000 } },
        { timestamps: true }
    )
);

/** Every collection that holds data of a user: account deletion and data export go through this list. */
export const OWNED = { items: Item, feedback: Feedback };
