/* ==========================================================================
   sample-data.js — curated fictional demo dataset
   Dates are generated relative to the day of first launch so that overdue,
   due-soon, active and returned loans are always demonstrable.
   ========================================================================== */
(function (LMS) {
  "use strict";

  var BOOKS = [
    { id: "BK-001", title: "The Midnight Library", author: "Matt Haig", isbn: "9781786892737", category: "Fiction", totalCopies: 6, addedOffset: -40 },
    { id: "BK-002", title: "Sapiens", author: "Yuval Noah Harari", isbn: "9780099590088", category: "History", totalCopies: 4, addedOffset: -120 },
    { id: "BK-003", title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884", category: "Technology", totalCopies: 5, addedOffset: -200 },
    { id: "BK-004", title: "The Design of Everyday Things", author: "Don Norman", isbn: "9780465050659", category: "Design", totalCopies: 3, addedOffset: -95 },
    { id: "BK-005", title: "Atomic Habits", author: "James Clear", isbn: "9780735211292", category: "Self Development", totalCopies: 8, addedOffset: -60 },
    { id: "BK-006", title: "The Silent Patient", author: "Alex Michaelides", isbn: "9781250301697", category: "Thriller", totalCopies: 4, addedOffset: -30 },
    { id: "BK-007", title: "Educated", author: "Tara Westover", isbn: "9780099511021", category: "Memoir", totalCopies: 2, addedOffset: -180 },
    { id: "BK-008", title: "The Psychology of Money", author: "Morgan Housel", isbn: "9780857197689", category: "Finance", totalCopies: 5, addedOffset: -20 },
    { id: "BK-009", title: "A Brief History of Time", author: "Stephen Hawking", isbn: "9780553380163", category: "Science", totalCopies: 3, addedOffset: -300 },
    { id: "BK-010", title: "The Alchemist", author: "Paulo Coelho", isbn: "9780062315007", category: "Fiction", totalCopies: 7, addedOffset: -75 },
    { id: "BK-011", title: "Thinking, Fast and Slow", author: "Daniel Kahneman", isbn: "9780374533557", category: "Psychology", totalCopies: 3, addedOffset: -110 },
    { id: "BK-012", title: "The Lean Startup", author: "Eric Ries", isbn: "9780670921607", category: "Business", totalCopies: 4, addedOffset: -85 },
    { id: "BK-013", title: "Norwegian Wood", author: "Haruki Murakami", isbn: "9781860465123", category: "Fiction", totalCopies: 2, addedOffset: -6 },
    { id: "BK-014", title: "The Art of War", author: "Sun Tzu", isbn: "9781599869773", category: "Philosophy", totalCopies: 5, addedOffset: -400 },
    { id: "BK-015", title: "Deep Work", author: "Cal Newport", isbn: "9780349411903", category: "Productivity", totalCopies: 4, addedOffset: -14 },
    { id: "BK-016", title: "Salt, Fat, Acid, Heat", author: "Samin Nosrat", isbn: "9781476753836", category: "Cooking", totalCopies: 2, addedOffset: -9 },
    { id: "BK-017", title: "Dune", author: "Frank Herbert", isbn: "9780441013593", category: "Sci-Fi", totalCopies: 6, addedOffset: -3 },
    { id: "BK-018", title: "The Immortal Life of Henrietta Lacks", author: "Rebecca Skloot", isbn: "9781400052189", category: "Science", totalCopies: 3, addedOffset: -2 },
    { id: "BK-019", title: "The Library Book", author: "Susan Orlean", isbn: "9781476740188", category: "Reference", totalCopies: 2, addedOffset: -1 },
    { id: "BK-020", title: "Outdated Reference Atlas", author: "Editorial Board", isbn: "9780000000002", category: "Reference", totalCopies: 1, addedOffset: -600, archived: true }
  ];

  var STUDENTS = [
    { id: "STU-1001", studentId: "STU-1001", name: "Aarav Sharma", email: "aarav.sharma@athenaeum.edu", course: "Computer Science", year: 3, joinedAt: "2023-09-04" },
    { id: "STU-1002", studentId: "STU-1002", name: "Daniel Okoye", email: "daniel.okoye@athenaeum.edu", course: "Business Administration", year: 2, joinedAt: "2024-01-15" },
    { id: "STU-1003", studentId: "STU-1003", name: "Mei Lin Chen", email: "meilin.chen@athenaeum.edu", course: "Architecture", year: 4, joinedAt: "2022-09-12" },
    { id: "STU-1004", studentId: "STU-1004", name: "Lucas Ferreira", email: "lucas.ferreira@athenaeum.edu", course: "Literature", year: 2, joinedAt: "2024-02-02" },
    { id: "STU-1005", studentId: "STU-1005", name: "Sara Haddad", email: "sara.haddad@athenaeum.edu", course: "Psychology", year: 3, joinedAt: "2023-09-18" },
    { id: "STU-1006", studentId: "STU-1006", name: "Tomás Alvarez", email: "tomas.alvarez@athenaeum.edu", course: "Physics", year: 1, joinedAt: "2025-09-01" },
    { id: "STU-1007", studentId: "STU-1007", name: "Grace Mwangi", email: "grace.mwangi@athenaeum.edu", course: "Economics", year: 3, joinedAt: "2023-08-28" },
    { id: "STU-1008", studentId: "STU-1008", name: "Noah Bergström", email: "noah.bergstrom@athenaeum.edu", course: "Design", year: 2, joinedAt: "2024-01-08" }
  ];

  /* Active loans: offsets are days relative to "today" */
  var ACTIVE_LOANS = [
    { id: "LN-2001", bookId: "BK-001", studentId: "STU-1001", checkoutOffset: -18 },
    { id: "LN-2002", bookId: "BK-005", studentId: "STU-1002", checkoutOffset: -25 },
    { id: "LN-2003", bookId: "BK-007", studentId: "STU-1003", checkoutOffset: -12 },
    { id: "LN-2004", bookId: "BK-007", studentId: "STU-1004", checkoutOffset: -30 },
    { id: "LN-2005", bookId: "BK-016", studentId: "STU-1005", checkoutOffset: -10 },
    { id: "LN-2006", bookId: "BK-016", studentId: "STU-1006", checkoutOffset: -22 },
    { id: "LN-2007", bookId: "BK-011", studentId: "STU-1007", checkoutOffset: -5 },
    { id: "LN-2008", bookId: "BK-013", studentId: "STU-1008", checkoutOffset: -8 },
    { id: "LN-2009", bookId: "BK-002", studentId: "STU-1001", checkoutOffset: -20 },
    { id: "LN-2010", bookId: "BK-009", studentId: "STU-1002", checkoutOffset: -19 },
    { id: "LN-2011", bookId: "BK-018", studentId: "STU-1004", checkoutOffset: -3 },
    { id: "LN-2012", bookId: "BK-003", studentId: "STU-1006", checkoutOffset: -27 },
    { id: "LN-2013", bookId: "BK-017", studentId: "STU-1003", checkoutOffset: -2 },
    { id: "LN-2014", bookId: "BK-008", studentId: "STU-1005", checkoutOffset: -7 },
    { id: "LN-2015", bookId: "BK-015", studentId: "STU-1007", checkoutOffset: -1 }
  ];

  /* Completed loans: checkoutOffset / returnOffset (negative = days ago) */
  var RETURNED_LOANS = [
    { id: "LN-1996", bookId: "BK-001", studentId: "STU-1002", checkoutOffset: -60, returnOffset: -42 },
    { id: "LN-1997", bookId: "BK-004", studentId: "STU-1005", checkoutOffset: -50, returnOffset: -26 },
    { id: "LN-1998", bookId: "BK-010", studentId: "STU-1003", checkoutOffset: -45, returnOffset: -24 },
    { id: "LN-1999", bookId: "BK-017", studentId: "STU-1007", checkoutOffset: -35, returnOffset: -17 },
    { id: "LN-2000", bookId: "BK-012", studentId: "STU-1008", checkoutOffset: -70, returnOffset: -44 }
  ];

  function build(today) {
    var Util = LMS.Util;
    var date = today || Util.todayISO();
    var loanPeriod = 21;

    function offset(amount) {
      return Util.addDays(date, amount);
    }

    var books = BOOKS.map(function (book) {
      return {
        id: book.id,
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        category: book.category,
        totalCopies: book.totalCopies,
        availableCopies: book.totalCopies,
        archived: !!book.archived,
        addedAt: offset(book.addedOffset)
      };
    });

    var loans = ACTIVE_LOANS.map(function (loan) {
      var checkoutDate = offset(loan.checkoutOffset);
      return {
        id: loan.id,
        bookId: loan.bookId,
        studentId: loan.studentId,
        checkoutDate: checkoutDate,
        dueDate: Util.addDays(checkoutDate, loanPeriod),
        returnDate: null,
        status: "active",
        issuedBy: "Ava Mitchell"
      };
    }).concat(RETURNED_LOANS.map(function (loan) {
      var checkoutDate = offset(loan.checkoutOffset);
      return {
        id: loan.id,
        bookId: loan.bookId,
        studentId: loan.studentId,
        checkoutDate: checkoutDate,
        dueDate: Util.addDays(checkoutDate, loanPeriod),
        returnDate: offset(loan.returnOffset),
        status: "returned",
        issuedBy: "Ava Mitchell"
      };
    }));

    /* Derive availability from active loans so inventory is always consistent. */
    books.forEach(function (book) {
      var onLoan = loans.filter(function (loan) {
        return loan.bookId === book.id && loan.status === "active";
      }).length;
      book.availableCopies = Math.max(0, book.totalCopies - onLoan);
    });

    return {
      books: books,
      students: STUDENTS.map(function (student) { return Object.assign({}, student); }),
      loans: loans,
      settings: {
        loanPeriodDays: loanPeriod,
        maxLoansPerStudent: 4,
        demoStudentId: "STU-1001"
      }
    };
  }

  LMS.SampleData = {
    build: build,
    categories: ["Fiction", "History", "Technology", "Design", "Self Development", "Thriller", "Memoir", "Finance", "Science", "Psychology", "Business", "Philosophy", "Productivity", "Cooking", "Sci-Fi", "Reference", "Poetry", "Biography"]
  };
})(window.LMS = window.LMS || {});
