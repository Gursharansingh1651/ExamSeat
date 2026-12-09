"use strict";

const crypto = require("crypto");
const mongoose = require("mongoose");

function isMongoConnected() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function generateId() {
  return crypto.randomBytes(12).toString("hex");
}

function cloneValue(val) {
  if (val === null || val === undefined || typeof val !== "object") {
    return val;
  }
  if (val instanceof Date) {
    return new Date(val.getTime());
  }
  if (Array.isArray(val)) {
    return val.map(cloneValue);
  }
  const out = {};
  for (const key of Object.keys(val)) {
    out[key] = cloneValue(val[key]);
  }
  return out;
}

function matchesFilter(doc, filter) {
  if (!filter || typeof filter !== "object") {
    return true;
  }

  for (const [key, condition] of Object.entries(filter)) {
    const value = doc[key];

    if (
      condition !== null &&
      typeof condition === "object" &&
      !Array.isArray(condition) &&
      !(condition instanceof Date)
    ) {
      if ("$ne" in condition) {
        if (String(value) === String(condition.$ne)) {
          return false;
        }
      }
      if ("$in" in condition) {
        const targets = (condition.$in || []).map(String);
        if (Array.isArray(value)) {
          const hasAny = value.some((v) => targets.includes(String(v)));
          if (!hasAny) return false;
        } else if (!targets.includes(String(value))) {
          return false;
        }
      }
    } else if (key === "_id") {
      if (String(value) !== String(condition)) {
        return false;
      }
    } else if (value !== condition) {
      return false;
    }
  }

  return true;
}

function compareValues(a, b) {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a).localeCompare(String(b));
}

function applySort(items, sortSpec) {
  if (!sortSpec || typeof sortSpec !== "object") {
    return items;
  }
  const entries = Object.entries(sortSpec);
  if (entries.length === 0) {
    return items;
  }

  return [...items].sort((a, b) => {
    for (const [field, dir] of entries) {
      const order = dir === -1 || dir === "desc" ? -1 : 1;
      const cmp = compareValues(a[field], b[field]);
      if (cmp !== 0) return cmp * order;
    }
    return 0;
  });
}

function createQuery(executor) {
  let sortSpec = null;

  const query = {
    sort(spec) {
      sortSpec = spec;
      return query;
    },
    exec() {
      return Promise.resolve().then(() => executor(sortSpec));
    },
    then(onFulfilled, onRejected) {
      return query.exec().then(onFulfilled, onRejected);
    },
    catch(onRejected) {
      return query.exec().catch(onRejected);
    },
    finally(onFinally) {
      return query.exec().finally(onFinally);
    },
  };

  return query;
}

/**
 * Wraps a Mongoose model so all queries/writes automatically fall back to an
 * in-memory store whenever MongoDB is not connected.
 */
function createModel(MongooseModel, options = {}) {
  const store = [];
  const {
    defaults = {},
    normalize = null,
    beforeSave = null,
    methods = {},
  } = options;

  function hydrate(rawData, isNew = false) {
    const data = cloneValue(rawData || {});

    for (const [key, def] of Object.entries(defaults)) {
      if (data[key] === undefined) {
        data[key] = typeof def === "function" ? def() : cloneValue(def);
      }
    }

    if (normalize) {
      normalize(data);
    }

    if (!data._id) {
      data._id = generateId();
    }

    const doc = Object.assign({}, data);

    Object.defineProperty(doc, "_isNew", {
      value: isNew,
      writable: true,
      enumerable: false,
    });

    Object.defineProperty(doc, "toObject", {
      value: function () {
        const plain = {};
        for (const key of Object.keys(this)) {
          plain[key] = cloneValue(this[key]);
        }
        return plain;
      },
      enumerable: false,
    });

    for (const [methodName, fn] of Object.entries(methods)) {
      Object.defineProperty(doc, methodName, {
        value: fn,
        enumerable: false,
      });
    }

    Object.defineProperty(doc, "save", {
      value: async function () {
        const now = new Date().toISOString();
        if (normalize) {
          normalize(this);
        }
        if (beforeSave) {
          await beforeSave(this, this._isNew);
        }
        if (!this.createdAt) {
          this.createdAt = now;
        }
        this.updatedAt = now;

        const snapshot = this.toObject();
        const idx = store.findIndex((item) => String(item._id) === String(snapshot._id));
        if (idx >= 0) {
          store[idx] = snapshot;
        } else {
          store.push(snapshot);
        }
        this._isNew = false;
        return this;
      },
      enumerable: false,
    });

    return doc;
  }

  function ModelWrapper(data) {
    if (isMongoConnected()) {
      return new MongooseModel(data);
    }
    return hydrate(data, true);
  }

  ModelWrapper.find = function (filter = {}) {
    if (isMongoConnected()) {
      return MongooseModel.find(filter);
    }
    return createQuery((sortSpec) => {
      const matched = store.filter((item) => matchesFilter(item, filter));
      const sorted = applySort(matched, sortSpec);
      return sorted.map((item) => hydrate(item, false));
    });
  };

  ModelWrapper.findOne = function (filter = {}) {
    if (isMongoConnected()) {
      return MongooseModel.findOne(filter);
    }
    return createQuery((sortSpec) => {
      const matched = store.filter((item) => matchesFilter(item, filter));
      const sorted = applySort(matched, sortSpec);
      return sorted.length > 0 ? hydrate(sorted[0], false) : null;
    });
  };

  ModelWrapper.findById = async function (id) {
    if (isMongoConnected()) {
      return MongooseModel.findById(id);
    }
    const found = store.find((item) => String(item._id) === String(id));
    return found ? hydrate(found, false) : null;
  };

  ModelWrapper.findByIdAndUpdate = async function (id, update = {}, opts = {}) {
    if (isMongoConnected()) {
      return MongooseModel.findByIdAndUpdate(id, update, opts);
    }
    const idx = store.findIndex((item) => String(item._id) === String(id));
    if (idx < 0) return null;

    const existing = cloneValue(store[idx]);
    for (const [key, val] of Object.entries(update)) {
      if (val !== undefined) {
        existing[key] = cloneValue(val);
      }
    }
    if (normalize) {
      normalize(existing);
    }
    existing.updatedAt = new Date().toISOString();
    store[idx] = existing;

    return hydrate(existing, false);
  };

  ModelWrapper.findByIdAndDelete = async function (id) {
    if (isMongoConnected()) {
      return MongooseModel.findByIdAndDelete(id);
    }
    const idx = store.findIndex((item) => String(item._id) === String(id));
    if (idx < 0) return null;
    const [removed] = store.splice(idx, 1);
    return hydrate(removed, false);
  };

  ModelWrapper.deleteOne = async function (filter = {}) {
    if (isMongoConnected()) {
      return MongooseModel.deleteOne(filter);
    }
    const idx = store.findIndex((item) => matchesFilter(item, filter));
    if (idx < 0) return { deletedCount: 0 };
    store.splice(idx, 1);
    return { deletedCount: 1 };
  };

  ModelWrapper.insertMany = async function (docs = []) {
    if (isMongoConnected()) {
      return MongooseModel.insertMany(docs);
    }
    const inserted = [];
    for (const raw of docs) {
      const doc = hydrate(raw, true);
      await doc.save();
      inserted.push(doc);
    }
    return inserted;
  };

  return ModelWrapper;
}

module.exports = createModel;
