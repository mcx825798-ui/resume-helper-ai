// describe("title",()=>{
//   it("item", ()=>{
//     // AAA - arange, act, assert
//     // setup
//     // exectute
//     // expect
//   }) // test()

//   it("should xxxx", ()=>{
//     // AAA - arange, act, assert
//     // setup
//     // exectute
//     // expect
//   }) // test()

//   describe("title",()=>{});
// })

// lifecyle hooks
// beforeAll
//  beforeEach
//    it/test
//  afterEach
// afterAll

function sum(a, b) {
  return a + b;
}

describe('sum function', () => {
  it('should return correct sum of two numbers', () => {
    const a = 1;
    const b = 2;

    const result = sum(a, b);

    expect(result).toBe(3);
    // toEqual
    // toBeDefined, toBeNull
    // toHaveBeenCalled, toHaveBeenCalledWith
  });
});
