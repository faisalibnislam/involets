import Foundation

/* A value from the account whose shape the account does not fix: an
 * invoice's lines and payment block, a trash item's payload, the brand, the
 * desk's own state. Kept whole and sent back whole, so the app never drops a
 * key it does not understand — the desk wrote it, the desk will read it. */
enum JSON: Codable, Equatable, Hashable {
  case null
  case bool(Bool)
  case number(Double)
  case string(String)
  case array([JSON])
  case object([String: JSON])

  init(from decoder: Decoder) throws {
    let c = try decoder.singleValueContainer()
    if c.decodeNil() { self = .null }
    else if let b = try? c.decode(Bool.self) { self = .bool(b) }
    else if let n = try? c.decode(Double.self) { self = .number(n) }
    else if let s = try? c.decode(String.self) { self = .string(s) }
    else if let a = try? c.decode([JSON].self) { self = .array(a) }
    else if let o = try? c.decode([String: JSON].self) { self = .object(o) }
    else { self = .null }
  }

  func encode(to encoder: Encoder) throws {
    var c = encoder.singleValueContainer()
    switch self {
    case .null: try c.encodeNil()
    case .bool(let b): try c.encode(b)
    case .number(let n): try c.encode(n)
    case .string(let s): try c.encode(s)
    case .array(let a): try c.encode(a)
    case .object(let o): try c.encode(o)
    }
  }

  /* From and to what JSONSerialization reads and writes. An NSNumber that is
     a boolean stays one: CFBoolean is the only way to tell. */
  init(any: Any?) {
    switch any {
    case nil, is NSNull: self = .null
    case let n as NSNumber:
      if CFGetTypeID(n) == CFBooleanGetTypeID() { self = .bool(n.boolValue) } else { self = .number(n.doubleValue) }
    case let s as String: self = .string(s)
    case let a as [Any]: self = .array(a.map { JSON(any: $0) })
    case let o as [String: Any]: self = .object(o.mapValues { JSON(any: $0) })
    default: self = .null
    }
  }

  var any: Any {
    switch self {
    case .null: return NSNull()
    case .bool(let b): return b
    case .number(let n): return n == n.rounded() && abs(n) < 1e15 ? NSNumber(value: Int64(n)) : NSNumber(value: n)
    case .string(let s): return s
    case .array(let a): return a.map(\.any)
    case .object(let o): return o.mapValues(\.any)
    }
  }

  subscript(key: String) -> JSON? {
    get { if case .object(let o) = self { return o[key] }; return nil }
    set {
      guard case .object(var o) = self else { return }
      o[key] = newValue
      self = .object(o)
    }
  }

  var string: String? {
    switch self {
    case .string(let s): return s
    case .number(let n): return n == n.rounded() ? String(Int64(n)) : String(n)
    default: return nil
    }
  }
  var double: Double? {
    switch self {
    case .number(let n): return n
    case .string(let s): return Double(s)
    default: return nil
    }
  }
  var bool: Bool? { if case .bool(let b) = self { return b }; return nil }
  var array: [JSON]? { if case .array(let a) = self { return a }; return nil }
  var object: [String: JSON]? { if case .object(let o) = self { return o }; return nil }
  var isNull: Bool { if case .null = self { return true }; return false }
}

/* Rows travel as JSON both ways; these two are the whole of the plumbing. */
enum Wire {
  static func decode<T: Decodable>(_ type: T.Type, from any: Any?) -> T? {
    guard let any = any, JSONSerialization.isValidJSONObject(any) || any is [Any],
          let data = try? JSONSerialization.data(withJSONObject: any) else { return nil }
    return try? JSONDecoder().decode(T.self, from: data)
  }

  static func object<T: Encodable>(_ value: T) -> Any {
    guard let data = try? JSONEncoder().encode(value),
          let obj = try? JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed]) else { return NSNull() }
    return obj
  }

  /* A row's identity for the sync: its encoded bytes, keys sorted, so two
     copies of the same row compare equal whatever order they were built in. */
  static func fingerprint<T: Encodable>(_ value: T) -> Data {
    (try? sortedEncoder.encode(value)) ?? Data()
  }

  /* One encoder for every row of every save, rather than one per row; its
     settings never change after this, which is what makes sharing it safe. */
  private static let sortedEncoder: JSONEncoder = {
    let e = JSONEncoder()
    e.outputFormatting = [.sortedKeys]
    return e
  }()
}
